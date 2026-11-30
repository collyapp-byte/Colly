import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { prisma } from "@/lib/prisma";
import {
  isPublicRoute,
  isUnknownGeoRoute,
  NOT_FOUND_REWRITE_PATH,
} from "@/lib/public-routes";
import { isOwnerOnlyPath, STAFF_DENIED_REDIRECT, type TeamRole } from "@/lib/team";

import { getSupabaseEnv, isMissingConfigError } from "./env";

/** Legacy auth URLs: let their pages redirect into /get-started with the query intact. */
const AUTH_PATHS = ["/login", "/signup"];

/**
 * Legacy agent auth URLs. Signed-out visitors may reach these so their pages
 * redirect to `/get-started?role=agent` without losing the query; any other
 * `/agents/*` page sends them there through the proxy instead.
 */
const AGENT_PUBLIC_PATHS = ["/agents/login", "/agents/signup"];

/**
 * Legacy sign-in URL a signed-in visitor with a tenant is bounced away from.
 *
 * `/signup` and `/get-started` are deliberately absent. A Supabase account can
 * be signed in without a matching `User`/`Business` row, and `login`
 * (lib/auth-actions.ts) sends exactly those accounts to /get-started to finish
 * onboarding. Signed-in owners may also open /get-started to enroll a second
 * role from the workspace switcher, so it must never be blocked here.
 */
const SIGNED_IN_BLOCKED_PATHS = ["/login"];

function matchesPath(pathname: string, paths: string[]): boolean {
  return paths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      ({ name }) => name.startsWith("sb-") && name.includes("-auth-token"),
    );
}

function redirectWithCookies(url: URL, response: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

/**
 * The role the signed-in Supabase user has inside a business, or null when the
 * account has no tenant at all.
 *
 * Mirrors the matching in `lib/auth.ts` `loadTenant`: the owner's `User` row is
 * looked up on `supabaseUserId`, falling back to an unclaimed row with the same
 * email (the row `loadTenant` would adopt). Only when neither matches is the
 * address looked up in `TeamMember`, which is what makes an invited account
 * STAFF. Called only for /login and the owner-only settings paths, so the proxy
 * stays cheap on every other request.
 *
 * A failed lookup reports `null` (no tenant): a database blip must not lock an
 * owner out of the only page that can sign them out, and the owner-only pages
 * re-check the session in `requireAuth()` / `requireOwner()` anyway.
 */
async function resolveTenantRole(authUser: {
  id: string;
  email?: string | null;
}): Promise<TeamRole | null> {
  try {
    const byId = await prisma.user.findFirst({
      where: { supabaseUserId: authUser.id },
      select: { id: true },
    });
    if (byId) return "OWNER";

    if (!authUser.email) return null;

    const unclaimed = await prisma.user.findFirst({
      where: { email: authUser.email, supabaseUserId: null },
      select: { id: true },
    });
    if (unclaimed) return "OWNER";

    const staff = await prisma.teamMember.findFirst({
      where: { email: { equals: authUser.email, mode: "insensitive" } },
      select: { id: true },
    });

    return staff ? "STAFF" : null;
  } catch (error) {
    console.error("[proxy] could not resolve the tenant role:", error);
    return null;
  }
}

/**
 * Runs before every matched request (see the root `proxy.ts`).
 *
 * Five jobs:
 *  1. Answer `/locations/<unknown>`, `/countries/<unknown>` and `/vs/<unknown>`
 *     with a real 404 (see `isUnknownGeoRoute`) before any rendering starts.
 *  2. Skip public routes, `/get-started*`, `/chat/*` and `/api/*` entirely: no
 *     Supabase client, no `getUser()` and no database work on those requests.
 *  3. Do a cheap, optimistic redirect for signed-out visitors using cookie
 *     presence alone. Authoritative checks stay in the DAL, layouts and routes.
 *  4. Refresh the Supabase session for requests that do carry a session cookie
 *     and copy the rotated cookies onto redirects as well as the next response.
 *     Signed-in users *with a tenant* are sent away from the legacy /login;
 *     signed-in accounts may open /get-started to finish a profile or enroll
 *     another role, so it is never bounced here.
 *  5. Keep invited STAFF out of the owner-only settings areas
 *     (`OWNER_ONLY_PATHS`: billing, AI line, team) by bouncing them to
 *     `/dashboard?denied=staff_restricted`, which the dashboard turns into a
 *     toast.
 *
 * This is deliberately *not* the authorization layer. `requireAuth()` and
 * `getCurrentBusinessId()` re-check the session where the data is actually
 * read, which is what protects the API routes — and because `/api` is skipped
 * here, the owner-only mutation routes check `requireOwnerApi()` themselves.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const { pathname } = request.nextUrl;

  // Programmatic GEO pages (`/locations/<city>`, `/vs/<competitor>`) only exist
  // for the records in their data modules. An unknown slug has to answer with a
  // real 404 *before* the partially prerendered shell streams, otherwise
  // `notFound()` inside the page can only leave the 200 status in place (see
  // `isUnknownGeoRoute`). This runs first: it needs no session and no database.
  if (isUnknownGeoRoute(pathname)) {
    const notFoundUrl = request.nextUrl.clone();
    notFoundUrl.pathname = NOT_FOUND_REWRITE_PATH;
    notFoundUrl.search = "";
    return NextResponse.rewrite(notFoundUrl);
  }

  const isApiRoute = pathname === "/api" || pathname.startsWith("/api/");
  if (isApiRoute || isPublicRoute(pathname)) {
    return response;
  }

  const isAuthPath = matchesPath(pathname, AUTH_PATHS);
  const isAgentPublic = matchesPath(pathname, AGENT_PUBLIC_PATHS);
  const isAgentArea = pathname === "/agents" || pathname.startsWith("/agents/");
  const isProtected = !isAuthPath && !isAgentPublic;

  function redirectToGetStarted() {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/get-started";
    loginUrl.search = isAgentArea ? "?role=agent" : "";
    return redirectWithCookies(loginUrl, response);
  }

  if (!hasSessionCookie(request)) {
    return isProtected ? redirectToGetStarted() : response;
  }

  let supabase;
  try {
    const { url, key } = getSupabaseEnv();

    supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Rebuild the response so the refreshed cookies travel with it.
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });
  } catch (error) {
    // Without Supabase credentials every request would 500, which makes an
    // unconfigured app impossible to look at. Let the request through instead;
    // the pages that need auth report the configuration error themselves.
    if (isMissingConfigError(error)) {
      console.error(`[proxy] ${error.message}`);
      return response;
    }
    throw error;
  }

  // getUser() validates the token against Supabase Auth and returns null when
  // the cookie is stale, so it doubles as the authoritative signed-in check.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return isProtected ? redirectToGetStarted() : response;
  }

  if (
    matchesPath(pathname, SIGNED_IN_BLOCKED_PATHS) &&
    (await resolveTenantRole(user)) !== null
  ) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return redirectWithCookies(dashboardUrl, response);
  }

  // Team Collaboration: an invited STAFF account may use the dashboard, but
  // not the owner's money or channel settings. The flag in the redirect target
  // is the closest a proxy can get to a toast — the overview page raises it.
  if (isOwnerOnlyPath(pathname) && (await resolveTenantRole(user)) === "STAFF") {
    const deniedUrl = new URL(STAFF_DENIED_REDIRECT, request.nextUrl.origin);
    return redirectWithCookies(deniedUrl, response);
  }

  return response;
}
