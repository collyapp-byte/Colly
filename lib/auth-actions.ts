"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { isMissingConfigError } from "@/lib/supabase/env";
import { FREE_PLAN_LIMITS, isPlanTierName } from "@/lib/plans";
import { DEFAULT_INDUSTRY, isChannel, isIndustry } from "@/lib/business";
import {
  isValidEmail,
  isStrongPassword,
  WEAK_PASSWORD_ERROR,
} from "@/lib/validators";
import {
  emailVerificationMessage,
  type AuthFormState,
} from "@/lib/auth-form";

/**
 * `User.password` is still NOT NULL in the database, but Supabase Auth is now
 * the source of truth for credentials. Rows created here store an empty string
 * in that column; it can be dropped in a later migration.
 */
const UNUSED_PASSWORD = "";

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** Passwords are read verbatim: leading/trailing spaces are part of them. */
function readPassword(formData: FormData): string {
  const value = formData.get("password");
  return typeof value === "string" ? value : "";
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Creates the Supabase Auth user, then the Business and the owner User row.
 *
 * The tenant rows are matched on email: an account whose rows already exist but
 * isn't linked to a Supabase user yet (an invited owner, or the seeded demo
 * business) is adopted instead of duplicated.
 */
export async function signup(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const businessName = readField(formData, "businessName");
  const ownerName = readField(formData, "ownerName");
  const formEmail = readField(formData, "email").toLowerCase();
  const phone = readField(formData, "phone");
  const password = readPassword(formData);
  // Optional: the agent who set the business up. Blank on most signups.
  const agentId = readField(formData, "agentId");
  // Channel chosen on the signup form ("TELEGRAM" | "TELEGRAM" | "DISCORD");
  // anything missing or unrecognised falls back to the schema default.
  const channelField = readField(formData, "channel");
  const channel = isChannel(channelField) ? channelField : "TELEGRAM";
  // The vertical from `/get-started?industry=hotel`. Hidden field, so it is
  // re-validated here; an unknown or missing value leaves the Business row on
  // the schema default ("RETAIL").
  const industryField = readField(formData, "industry");
  const industry = isIndustry(industryField) ? industryField : null;
  // The tier picked on the pricing page (?plan=green). Kept only when it is a
  // real tier, so the billing page can pre-select it.
  const planField = readField(formData, "plan");
  const selectedPlan = isPlanTierName(planField) ? planField : null;

  // Google sign-ups arrive already authenticated: the OAuth callback created a
  // Supabase session, so there is no password to create. Reuse that identity
  // instead of calling signUp again.
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  let sessionUser: { id: string; email: string | null } | null = null;

  try {
    supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      sessionUser = {
        id: session.user.id,
        email: session.user.email ?? null,
      };
    }
  } catch (error) {
    if (isMissingConfigError(error)) {
      return { error: error.message, notice: null };
    }

    console.error("[signup] session:", error);
    return {
      error: "Could not create your account. Please try again.",
      notice: null,
    };
  }

  if (!supabase) {
    return {
      error: "Could not create your account. Please try again.",
      notice: null,
    };
  }

  const isOAuth = sessionUser !== null;
  const email = (sessionUser?.email ?? formEmail).toLowerCase();

  if (
    !businessName ||
    !ownerName ||
    !phone ||
    !email ||
    (!isOAuth && !password)
  ) {
    return { error: "Please fill in every field.", notice: null };
  }
  if (!isValidEmail(email)) {
    return { error: "Enter a valid email address.", notice: null };
  }
  if (!isOAuth && !isStrongPassword(password)) {
    return { error: WEAK_PASSWORD_ERROR, notice: null };
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  // Already claimed by a Supabase account: sign in instead of taking it over.
  // The same Google user revisiting signup simply goes to their dashboard.
  if (existing?.supabaseUserId) {
    if (sessionUser && existing.supabaseUserId === sessionUser.id) {
      redirect("/dashboard");
    }
    return { error: "That email is already registered. Sign in instead.", notice: null };
  }

  try {
    // OAuth users already have a Supabase identity; email sign-ups create one.
    let authUserId: string;
    let needsEmailVerification = false;

    if (sessionUser) {
      authUserId = sessionUser.id;
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: ownerName, business_name: businessName },
        },
      });

      if (error) {
        console.error("[signup] supabase:", error.message);
        return { error: error.message, notice: null };
      }

      if (!data.user) {
        return { error: "Could not create your account. Please try again.", notice: null };
      }

      // Held in a const so the narrowing survives below.
      const authUser = data.user;

      // When the email is already registered Supabase returns a placeholder user
      // with no identities (so the API can't be used to discover which emails
      // exist). Bail out before creating a business for a stranger's account.
      if (authUser.identities && authUser.identities.length === 0) {
        return { error: "That email is already registered. Sign in instead.", notice: null };
      }

      authUserId = authUser.id;
      // With "Confirm email" enabled there is no session yet, so the user has
      // to confirm the address before they can sign in.
      needsEmailVerification = !data.session;
    }

    // Optional referral: credit the agent whose ID was entered. An unknown ID is
    // ignored (the signup still succeeds) rather than failing the whole form.
    const referringAgent = agentId
      ? await prisma.agent.findUnique({ where: { agentNumber: agentId } })
      : null;

    if (agentId && !referringAgent) {
      console.warn(
        `[signup] agent ID "${agentId}" doesn't match any agent; continuing without a referral.`,
      );
    }

    if (existing) {
      // Adopt the pre-created tenant: link it to this new auth user.
      await prisma.user.update({
        where: { id: existing.id },
        data: { supabaseUserId: authUserId },
      });

      // Record the referral on the adopted business when one was given and it
      // doesn't already have a referrer.
      if (referringAgent) {
        await prisma.business.updateMany({
          where: { id: existing.businessId, referredByAgentId: null },
          data: {
            referredByAgentId: referringAgent.id,
            commissionEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          },
        });
      }

      // The tier picked on the pricing page is remembered for the adopted
      // business too, so the billing page pre-selects it after signup.
      if (selectedPlan) {
        await prisma.business.update({
          where: { id: existing.businessId },
          data: { selectedPlan },
        });
      }

      // Same for the vertical: an owner who signed up from /hotels keeps the
      // hotel persona even when their tenant row was pre-created (a seeded demo
      // business or an agent-provisioned account).
      if (industry) {
        await prisma.business.update({
          where: { id: existing.businessId },
          data: { industry },
        });
      }
    } else {
      // A business and its owner must appear together, or neither.
      await prisma.$transaction(async (tx) => {
        const business = await tx.business.create({
          data: {
            name: businessName,
            phone,
            // Contact number stored on the business.
            whatsappNumber: phone,
            // Channel picked on the signup form; drives which connection flow
            // the AI Line settings page shows.
            channel,
            // The vertical the owner arrived from (/hotels → "HOTEL"). It picks
            // the AI persona; signup without a vertical stays on the default.
            industry: industry ?? DEFAULT_INDUSTRY,
            // Every new account starts on the permanent Free tier: no card, no
            // expiry, 80 AI credits every month. A successful plan charge
            // overwrites both `plan` and `planCredits`.
            plan: "free",
            planStatus: "inactive",
            // Credit Economy (Split Wallet): the Free grant lands in the
            // monthly-allowance bucket; top-ups are bought, so they start at 0.
            planCredits: FREE_PLAN_LIMITS.credits,
            topUpCredits: 0,
            // Starts the 30-day Free re-grant clock at signup. Only Free rows are
            // re-granted lazily (lib/auth-guards.ts); paid tiers are re-granted by
            // the Paystack charge and ignore this column.
            lastFreeGrantAt: new Date(),
            // The tier picked on the pricing page (?plan=green): remembered so
            // the billing page pre-selects it.
            selectedPlan,
            referredByAgentId: referringAgent?.id ?? null,
            // Agents earn 15% for 12 months from signup when they refer a business.
            commissionEndsAt: referringAgent
              ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
              : null,
          },
        });

        await tx.user.create({
          data: {
            businessId: business.id,
            email,
            name: ownerName,
            password: UNUSED_PASSWORD,
            role: "owner",
            supabaseUserId: authUserId,
          },
        });
      });
    }

    // With "Confirm email" enabled in Supabase there is no session yet, so the
    // user has to confirm before they can sign in. The flag tells the form to
    // show the "check your email" screen instead of the dashboard. OAuth users
    // already have a verified address, so this branch never applies to them.
    if (needsEmailVerification) {
      return {
        error: null,
        notice: emailVerificationMessage(email),
        requiresEmailVerification: true,
        email,
      };
    }
  } catch (error) {
    if (isMissingConfigError(error)) {
      return { error: error.message, notice: null };
    }
    if (isUniqueViolation(error)) {
      return { error: "That email is already registered. Sign in instead.", notice: null };
    }

    console.error("[signup]", error);
    return { error: "Could not create your account. Please try again.", notice: null };
  }

  redirect("/dashboard");
}

/**
 * Points the tenant row for `email` at the Supabase user that just signed in.
 *
 * Rows are normally claimed by the first sign-in through `loadTenant`, but that
 * only adopts rows that are still unclaimed (`supabaseUserId IS NULL`). A row
 * left pointing at a Supabase user that no longer exists -- the seeded demo
 * tenant after the seed recreated its rows, or an account whose auth user was
 * replaced -- stays unreachable forever otherwise, and the dashboard answers
 * with "signed in, but no business is linked to this account yet".
 *
 * Re-linking here is at least as safe as the render-time adoption in
 * `loadTenant`: Supabase has just checked the password for this exact address.
 *
 * Returns whether the account has a tenant to show. `false` means there is
 * neither a `User` row nor an invited `TeamMember` row for this address: the
  * caller sends such an account to /get-started?role=business, because a dashboard render would
 * answer with "signed in, but no business is linked to this account yet".
 * Invited staff are matched on `TeamMember.email` (they never get a `User` row),
 * so a staff sign-in lands on /dashboard instead of the signup form.
 *
 * A failure must not fail the sign-in -- the session is already valid and the
 * render-time lookup gets another chance on the next request -- so problems are
 * only logged.
 */
async function linkTenantToAuthUser(
  email: string,
  supabaseUserId: string,
): Promise<boolean> {
  try {
    const row = await prisma.user.findUnique({ where: { email } });

    if (!row) {
      // Not an owner. It may still be an invited staff member (Team
      // Collaboration), whose only link to the business is this email address.
      const teamMember = await prisma.teamMember.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });

      if (teamMember) return true;

      console.warn(
        `[login] Supabase user ${supabaseUserId} (${email}) is signed in but has no User row. ` +
          "Sending the account to /get-started?role=business to create its business.",
      );
      return false;
    }

    if (row.supabaseUserId === supabaseUserId) return true;

    await prisma.user.update({
      where: { id: row.id },
      data: { supabaseUserId },
    });

    return true;
  } catch (error) {
    // A lookup that errored says nothing about whether a tenant row exists, so
    // report "linked": a database blip must not hijack a working account to the
    // signup form, and a genuinely unlinked account still lands on /get-started on
    // the next sign-in (and on the render-time lookup in `loadTenant`).
    console.error("[login] could not link the tenant to the auth user:", error);
    return true;
  }
}

/** Signs in with email and password. */
export async function login(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readField(formData, "email").toLowerCase();
  const password = readPassword(formData);

  if (!email || !password) {
    return { error: "Enter your email and password.", notice: null };
  }

  // Whether the account has a tenant. Stays true when Supabase reports no user
  // (which the error branch above already handled) so the fallback stays "/".
  let hasTenant = true;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error("[login] supabase:", error.message);
      return { error: loginErrorMessage(error.message), notice: null };
    }

    if (data.user) {
      hasTenant = await linkTenantToAuthUser(email, data.user.id);
    }
  } catch (error) {
    if (isMissingConfigError(error)) {
      return { error: error.message, notice: null };
    }

    console.error("[login]", error);
    return { error: "Could not sign you in. Please try again.", notice: null };
  }

  // A Supabase account with no matching User row has no business to show, so it
  // goes to /get-started?role=business instead of a dashboard whose layout answers with "signed in,
  // but no business is linked to this account yet".
  redirect(hasTenant ? "/dashboard" : "/get-started?role=business");
}

/** Turns Supabase's auth errors into copy that reads naturally in the form. */
function loginErrorMessage(message: string): string {
  switch (message) {
    case "Invalid login credentials":
      return "Incorrect email or password.";
    case "Email not confirmed":
      return "Please check your email and click the confirmation link before signing in.";
    default:
      return message;
  }
}

/** Clears the Supabase session and returns to the login page. */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/get-started");
}
