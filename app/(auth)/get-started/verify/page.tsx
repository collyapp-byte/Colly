"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import {
  getStartedAuthCallbackUrl,
  getStartedRoleHref,
  readGetStartedQuery,
} from "@/lib/get-started";
import { createClient } from "@/lib/supabase/client";

function VerifyInner() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const query = readGetStartedQuery(params);
  const linkError = params.get("error");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(58);
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function setDigit(index: number, value: string) {
    const next = value.replace(/\D/g, "").slice(-1);
    setDigits((current) => {
      const copy = [...current];
      copy[index] = next;
      return copy;
    });
    if (next && index < 5) refs.current[index + 1]?.focus();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    event.preventDefault();
    const next = Array(6).fill("");
    text.split("").forEach((char, index) => {
      next[index] = char;
    });
    setDigits(next);
    refs.current[Math.min(text.length, 5)]?.focus();
  }

  async function verify() {
    const token = digits.join("");
    if (token.length !== 6) {
      setError("Enter all six digits.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (verifyError) {
        setError(
          "That code is invalid or expired. If your email had a sign-in link, open it instead.",
        );
        return;
      }
      router.push(getStartedRoleHref(query));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (cooldown > 0) return;
    setError(null);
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
      setCooldown(58);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend the code.");
    }
  }

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-pill-active text-main">
        <ShieldCheck className="h-5 w-5" aria-hidden />
      </span>
      <h1 className="text-[26px] font-semibold tracking-tight text-main">
        Security Check
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        Use the secure sign-in link we emailed you, or enter the code sent to{" "}
        <span className="font-medium text-main">{email || "your email"}</span>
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

      <button
        type="button"
        onClick={verify}
        disabled={pending}
        className="mt-6 h-12 w-full rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Verifying…" : "Verify Code"}
      </button>

      <button
        type="button"
        onClick={resend}
        disabled={cooldown > 0}
        className="mt-3 h-11 w-full rounded-full border border-card-border text-[12.5px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.98] disabled:opacity-70"
      >
        {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
      </button>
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
