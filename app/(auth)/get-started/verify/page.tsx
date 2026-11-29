"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import {
  getStartedAuthCallbackUrl,
  getStartedHref,
  getStartedRoleHref,
  readGetStartedQuery,
  safeAuthRedirectPath,
} from "@/lib/get-started";
import { SUPPORT_EMAIL } from "@/lib/site";
import { createClient } from "@/lib/supabase/client";

const RESEND_COOLDOWN_SECONDS = 60;

function isInvalidOrExpiredOtpError(message: string): boolean {
  return /(invalid|expired).*(otp|token|code)|(otp|token|code).*(invalid|expired)/i.test(
    message,
  );
}

function VerifyInner() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const query = readGetStartedQuery(params);
  const nextPath = safeAuthRedirectPath(params.get("next"), getStartedRoleHref(query));
  const linkError = params.get("error");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const submitting = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function setDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const nextDigits = [...digits];
    nextDigits[index] = digit;
    setDigits(nextDigits);
    if (digit && index < 5) refs.current[index + 1]?.focus();
    if (nextDigits.every(Boolean)) void verify(nextDigits.join(""));
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    event.preventDefault();
    const nextDigits = Array(6).fill("");
    text.split("").forEach((char, index) => {
      nextDigits[index] = char;
    });
    setDigits(nextDigits);
    refs.current[Math.min(text.length, 5)]?.focus();
    if (nextDigits.every(Boolean)) void verify(nextDigits.join(""));
  }

  async function verify(token = digits.join("")) {
    if (submitting.current) return;
    if (token.length !== 6) {
      setError("Enter all six digits.");
      return;
    }
    if (!email) {
      setError("Go back and enter your email address.");
      return;
    }
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const supabase = createClient();
      let verifyError = (
        await supabase.auth.verifyOtp({ email, token, type: "email" })
      ).error;
      if (verifyError && isInvalidOrExpiredOtpError(verifyError.message)) {
        verifyError = (
          await supabase.auth.verifyOtp({ email, token, type: "signup" })
        ).error;
      }
      if (verifyError) {
        setError(
          isInvalidOrExpiredOtpError(verifyError.message)
            ? "Invalid or expired code. Check your latest email or request a new one."
            : verifyError.message,
        );
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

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
      setError(err instanceof Error ? err.message : "Could not resend the email.");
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
        We sent a code to{" "}
        <span className="font-medium text-main">{email || "your email"}</span>
      </p>
      <p className="mt-3 text-[13px] text-muted">
        Enter the 6-digit code we sent you, or click the sign-in link in your email.
      </p>

      <div className="mt-7 flex items-center justify-between gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            value={digit}
            onChange={(event) => setDigit(index, event.target.value)}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digits[index] && index > 0) {
                refs.current[index - 1]?.focus();
              }
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Digit ${index + 1}`}
            maxLength={1}
            className="h-12 w-11 border-0 border-b-2 border-card-border bg-transparent text-center text-[20px] font-semibold text-main outline-none transition-colors focus:border-button-ink"
          />
        ))}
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
          A new code and sign-in link are on their way.
        </p>
      )}

      <button
        type="button"
        onClick={() => void verify()}
        disabled={pending}
        className="mt-6 h-12 w-full rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Verifying…" : "Verify Code"}
      </button>

      <p className="mt-5 border-t border-card-border pt-4 text-center text-[12px] leading-relaxed text-muted">
        Prefer a link? Click the Sign in button in the email we sent you—this tab or the email tab will log you straight in.
      </p>

      <button
        type="button"
        onClick={resend}
        disabled={cooldown > 0 || pending}
        className="mt-3 h-11 w-full rounded-full border border-card-border text-[12.5px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.98] disabled:opacity-70"
      >
        {cooldown > 0
          ? `Resend email in ${cooldown}s`
          : pending
            ? "Sending email…"
            : "Resend email"}
      </button>

      <p className="mt-5 text-center text-[12.5px] text-muted">
        <Link
          href={getStartedHref(query)}
          className="font-semibold text-main underline underline-offset-2 transition-opacity hover:opacity-70"
        >
          Use a different email
        </Link>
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

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <VerifyInner />
    </Suspense>
  );
}
