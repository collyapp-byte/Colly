"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { signup } from "@/lib/auth-actions";
import type { Industry } from "@/lib/business";
import { trackEvent } from "@/lib/analytics";
import { INITIAL_AUTH_STATE, emailVerificationMessage } from "@/lib/auth-form";
import { isStrongPassword, WEAK_PASSWORD_MESSAGE } from "@/lib/validators";
import { createClient } from "@/lib/supabase/client";
import { AuthAlert, AuthField } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";

/**
 * The business half of the signup flow: profile, channel choice and password.
 * Submitted through the `signup` server action, which creates the auth user,
 * the Business row (with the chosen channel) and the owner User row.
 *
 * `selectedPlan` is the tier the customer picked on the pricing page
 * ("?plan=green"). It rides along with the form so the server can store it on
 * the Business row and the billing page can pre-select that plan.
 */
export function BusinessSignupForm({
  referredBy,
  selectedPlan,
  industry,
}: {
  referredBy?: string;
  selectedPlan?: string;
  /** Vertical from `/get-started?industry=hotel`, already normalised by the page. */
  industry?: Industry | null;
}) {
  const [state, formAction, pending] = useActionState(
    signup,
    INITIAL_AUTH_STATE,
  );
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  // Send email-confirmation signups straight to the OTP screen, carrying the
  // address so the user only has to type the 6-digit code.
  useEffect(() => {
    if (state.requiresEmailVerification && state.email) {
      router.replace(
        `/verify-email?email=${encodeURIComponent(state.email)}`,
      );
    }
  }, [state.requiresEmailVerification, state.email, router]);

  // Umami: count a successful signup. This is the success state the client can
  // observe — `signup()` returns it when Supabase asks for the address to be
  // confirmed before sign-in. When confirmation is disabled the server action
  // redirects straight to /dashboard instead, and a server-side redirect leaves
  // the client with no post-success state to hook into.
  const signupTracked = useRef(false);
  useEffect(() => {
    if (signupTracked.current) return;
    if (!state.requiresEmailVerification && !state.notice) return;

    signupTracked.current = true;
    trackEvent("signup", { role: "business" });
  }, [state.requiresEmailVerification, state.notice]);

  // Google sign-ups land here already authenticated by Supabase. In that case
  // the email and password fields are pointless (and a password would never be
  // used), so the form only asks for the business details.
  const [isOAuth, setIsOAuth] = useState(false);
  const [oauthEmail, setOauthEmail] = useState("");
  const [oauthName, setOauthName] = useState("");

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active || !session?.user) return;

        const metadata = session.user.user_metadata ?? {};
        const fullName =
          typeof metadata.full_name === "string"
            ? metadata.full_name
            : typeof metadata.name === "string"
              ? metadata.name
              : "";

        setIsOAuth(true);
        setOauthEmail(session.user.email ?? "");
        setOauthName(fullName);
      } catch {
        // Missing Supabase config or no session: use the normal signup form.
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Client-side password strength check. The server action re-checks the same
  // rule, so this is a convenience rather than the security boundary. OAuth
  // users have no password to check.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (isOAuth) return;

    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");

    if (typeof password !== "string" || !isStrongPassword(password)) {
      event.preventDefault();
      toast.error(WEAK_PASSWORD_MESSAGE);
    }
  }

  async function handleSwitchAccount() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
  }

  // Email confirmation required: replace the form with a "check your email"
  // screen instead of sending the user to the dashboard.
  if (state.requiresEmailVerification || state.notice) {
    const verifyUrl = state.email 
      ? `/verify-email?email=${encodeURIComponent(state.email)}` 
      : "/verify-email";

    return (
      <div className="rounded-lg border border-gray-200 bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl text-gray-900">Check your email</h1>
        <div className="mt-6">
          <AuthAlert tone="success">
            {state.requiresEmailVerification
              ? emailVerificationMessage(state.email ?? "")
              : state.notice}
          </AuthAlert>
        </div>
        <p className="mt-6 text-sm text-gray-500">
          <Link
            href={verifyUrl}
            className="font-medium text-colly transition-colors hover:text-colly-hover"
          >
            Enter your 6-digit code here
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-surface p-6 sm:p-8">
      <h1 className="font-display text-2xl text-gray-900">
        {isOAuth ? "Finish setting up your business" : "Create your account"}
      </h1>
      <p className="mt-1 text-sm text-gray-500">
        {isOAuth
          ? `You're signed in with Google${
              oauthEmail ? ` as ${oauthEmail}` : ""
            }. Just tell us about your business.`
          : "Set Colly up for your business. It takes a minute."}
      </p>
      {isOAuth && (
        <button
          type="button"
          onClick={() => void handleSwitchAccount()}
          className="mt-2 text-sm font-medium text-red-600 transition-colors hover:text-red-700"
        >
          Not you? Sign out and use a different email
        </button>
      )}

      {!isOAuth ? (
        <>
          <div className="mt-6">
            <GoogleButton />
          </div>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-gray-200" aria-hidden />
            <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Or continue with
            </span>
            <span className="h-px flex-1 bg-gray-200" aria-hidden />
          </div>
        </>
      ) : null}

      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          id="businessName"
          label="Business name"
          name="businessName"
          placeholder="ABC Electronics"
          autoComplete="organization"
        />
        <AuthField
          key={oauthName}
          id="ownerName"
          label="Your name"
          name="ownerName"
          placeholder="Ada Obi"
          autoComplete="name"
          defaultValue={oauthName}
        />
        {!isOAuth ? (
          <AuthField
            id="email"
            label="Email"
            name="email"
            type="email"
            placeholder="you@business.com"
            autoComplete="email"
          />
        ) : null}
        <AuthField
          id="phone"
          label="Business Phone Number"
          name="phone"
          type="tel"
          placeholder="+2348012345678"
          autoComplete="tel"
          hint="Your primary business contact number. (You will connect your AI line in the next step)."
        />

        {/* The tier picked on the pricing page (?plan=green). Hidden so it is
            submitted with the form and stored on the Business row. */}
        {selectedPlan ? (
          <input type="hidden" name="plan" value={selectedPlan} />
        ) : null}

        {/* The vertical the customer arrived from (/hotels sends
            ?industry=hotel). Stored on the Business row and used to pick the AI
            persona — a hotel's assistant is a receptionist that asks for
            check-in and check-out dates. The signup action re-validates it. */}
        {industry ? (
          <input type="hidden" name="industry" value={industry} />
        ) : null}

        {/* Channel choice: kept for compatibility with the signup action. */}
        <input type="hidden" name="channel" value="TELEGRAM" />

        <div>
          <label
            htmlFor="agentId"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Agent ID{" "}
            <span className="font-normal text-gray-400">
              (if someone set you up)
            </span>
          </label>
          <input
            id="agentId"
            name="agentId"
            type="text"
            placeholder="AG-0001"
            autoComplete="off"
            defaultValue={referredBy}
            readOnly={Boolean(referredBy)}
            className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition-colors focus:border-colly focus:ring-2 focus:ring-colly/20 ${
              referredBy ? "cursor-not-allowed bg-gray-50 text-gray-600" : ""
            }`}
          />
          {referredBy && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-success">
              <Check className="h-3.5 w-3.5" aria-hidden />
              Referred by {referredBy}
            </p>
          )}
        </div>
        {!isOAuth ? (
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 pr-10 text-sm text-gray-900 outline-none transition-colors focus:border-colly focus:ring-2 focus:ring-colly/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 transition-colors hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden />
                )}
              </button>
            </div>
          </div>
        ) : null}

        {state.error && <AuthAlert tone="error">{state.error}</AuthAlert>}

        <Button type="submit" variant="primary" loading={pending} className="w-full">
          {isOAuth ? "Create Business Profile" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-gray-500">
        Already have an account?{" "}
        <Link
          href="/get-started?role=business"
          className="font-medium text-colly transition-colors hover:text-colly-hover"
        >
          Sign in
        </Link>
      </p>

      <p className="mt-3 text-center text-xs text-gray-400">
        Want to sell Colly?{" "}
        <Link
          href="/get-started?role=agent"
          className="font-medium text-colly transition-colors hover:text-colly-hover"
        >
          Apply to our Agent Program here.
        </Link>
      </p>
    </div>
  );
}