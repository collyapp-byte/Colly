"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  getStartedAuthCallbackUrl,
  getStartedVerifyHref,
  readGetStartedQuery,
} from "@/lib/get-started";
import { SUPPORT_EMAIL } from "@/lib/site";
import { createClient } from "@/lib/supabase/client";
import { isValidEmail } from "@/lib/validators";

function AccountEntryInner() {
  const router = useRouter();
  const query = readGetStartedQuery(useSearchParams());
  const [email, setEmail] = useState("");
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setPending(true);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: signup,
          emailRedirectTo: getStartedAuthCallbackUrl(
            window.location.origin,
            email,
            query,
          ),
        },
      });
      if (otpError) {
        setError(otpError.message);
        return;
      }
      router.push(getStartedVerifyHref(email, query));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the sign-in email.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        {signup ? "Create account" : "Sign in"}
      </p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-main">
        Your workspace
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        {signup
          ? "Start with your email. We will send a secure sign-in link or code."
          : "Enter your email and we will send a secure sign-in link or code."}
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <label className="block">
          <span className="text-[12px] font-medium text-muted">Email ID</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
            className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2.5 text-[14px] text-main outline-none transition-colors placeholder:text-hint focus:border-button-ink"
          />
        </label>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
        >
          {pending ? "Sending email…" : "Continue"}
          {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-muted">
        {signup ? "Already have an account?" : "Don't have an account?"}{" "}
        <button
          type="button"
          onClick={() => setSignup((value) => !value)}
          className="font-semibold text-main underline underline-offset-2 transition-opacity hover:opacity-70"
        >
          {signup ? "Sign in" : "Sign up"}
        </button>
      </p>
      <p className="mt-4 border-t border-card-border pt-4 text-center text-[12px] text-muted">
        Need help?{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="font-semibold text-main underline underline-offset-2 transition-opacity hover:opacity-70"
        >
          Email {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}

export default function AccountEntryPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <AccountEntryInner />
    </Suspense>
  );
}
