import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getStartedVerifyErrorHref,
  readGetStartedQuery,
  safeAuthRedirectPath,
} from "@/lib/get-started";
import { postAuthPathForIdentity } from "@/lib/post-auth";
import { getSupabaseEnv } from "@/lib/supabase/env";

const EMAIL_OTP_TYPES = new Set([
  "email",
  "signup",
  "magiclink",
  "recovery",
  "invite",
  "email_change",
]);

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const { searchParams } = requestUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const next = safeAuthRedirectPath(searchParams.get("next"));
  const email = searchParams.get("email")?.trim() ?? "";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || requestUrl.origin;

  const redirectTo = (path: string) =>
    NextResponse.redirect(new URL(path, appUrl));

  if (!code && !tokenHash) {
    return redirectTo("/get-started");
  }

  try {
    const cookieStore = await cookies();
    const { url, key } = getSupabaseEnv();
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    });

    const requestedType = searchParams.get("type") ?? "email";
    const type = EMAIL_OTP_TYPES.has(requestedType) ? requestedType : "email";
    const authError = code
      ? (await supabase.auth.exchangeCodeForSession(code)).error
      : tokenHash
        ? (await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error
        : null;

    if (!authError) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const destination = await postAuthPathForIdentity(
        user
          ? { id: user.id, email: user.email ?? (email || null) }
          : null,
        readGetStartedQuery(new URL(next, appUrl).searchParams).role,
        next,
      );
      return redirectTo(destination);
    }

    console.error("[AUTH_EXCHANGE_ERROR]", authError.message);
  } catch (err) {
    console.error("[AUTH_CALLBACK_CRASH]", err);
  }

  const failureQuery = readGetStartedQuery(new URL(next, appUrl).searchParams);
  return redirectTo(getStartedVerifyErrorHref(email, failureQuery));
}
