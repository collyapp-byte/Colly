"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import {
  getStartedAuthCallbackUrl,
  getStartedHref,
  readGetStartedQuery,
} from "@/lib/get-started";
import { createClient } from "@/lib/supabase/client";

const RESEND_COOLDOWN_SECONDS = 60;

function VerifyInner() {
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const query = readGetStartedQuery(params);
  const linkError = params.get("error");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function resend() {
    if (cooldown > 0 || pending) return;
    setPending(true);
    setError(null);
    setSent(false);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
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
      setSent(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend the sign-in link.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-pill-active text-main">
        <Mail className="h-5 w-5" aria-hidden />
      </span>
      <h1 className="text-[26px] font-semibold tracking-tight text-main">
        Check your email
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        We sent a sign-in link to{" "}
        <span className="font-medium text-main">{email || "your email"}</span>
      </p>

      <div className="mt-6 space-y-2.5 text-[13px] leading-relaxed text-muted">
        <p>
          Open the email and click the sign-in link to continue. It signs you in
          automatically, so there is no code to enter.
        </p>
        <p>If you do not see it, check your Spam or Promotions folder.</p>
      </div>

      {linkError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
          That sign-in link is invalid or has expired. Request a new email below.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      {sent && (
        <p className="mt-4 rounded-xl bg-pill-active px-3 py-2 text-[12px] text-main">
          A new sign-in link is on its way.
        </p>
      )}

      <button
        type="button"
        onClick={resend}
        disabled={cooldown > 0 || pending}
        className="mt-6 h-12 w-full rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
      >
        {cooldown > 0
          ? `Resend sign-in link in ${cooldown}s`
          : pending
            ? "Sending link…"
            : "Resend sign-in link"}
      </button>

      <p className="mt-5 text-center text-[12.5px] text-muted">
        <Link
          href={getStartedHref(query)}
          className="font-semibold text-main underline underline-offset-2 transition-opacity hover:opacity-70"
        >
          Use a different email
        </Link>
      </p>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <VerifyInner />
    </Suspense>
  );
}
