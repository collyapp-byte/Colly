"use client";

import { Suspense, useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getStartedFormHref,
  getStartedRoleHref,
  readGetStartedQuery,
} from "@/lib/get-started";
import {
  completeBusinessOnboarding,
  resolvePostOtpPath,
} from "@/lib/onboarding-actions";
import { INITIAL_AUTH_STATE } from "@/lib/auth-form";

function BusinessOnboardingInner() {
  const router = useRouter();
  const query = readGetStartedQuery(useSearchParams());
  const [state, formAction, pending] = useActionState(
    completeBusinessOnboarding,
    INITIAL_AUTH_STATE,
  );
  const businessFormHref = getStartedFormHref("business", query);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const destination = await resolvePostOtpPath("business", businessFormHref);
        if (active && destination !== businessFormHref) router.replace(destination);
      } catch (err) {
        console.error("[get-started] business guard:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [businessFormHref, router]);

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        Business Owner
      </p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-main">
        Set up your workspace
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        A few details and your AI assistant is ready to meet customers.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        {query.industry && <input type="hidden" name="industry" value={query.industry} />}
        {query.plan && <input type="hidden" name="plan" value={query.plan} />}
        {query.ref && <input type="hidden" name="ref" value={query.ref} />}
        <Field label="Business name" name="businessName" placeholder="ABC Electronics" required />
        <Field label="Your name" name="ownerName" placeholder="Ada Obi" required />
        <Field
          label="Business phone number"
          name="phone"
          type="tel"
          placeholder="0801 234 5678"
          required
        />
        <Field
          label="Agent ID (optional)"
          name="agentId"
          placeholder="AG-1234"
        />

        {state.error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="h-12 w-full rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
        >
          {pending ? "Creating workspace…" : "Enter dashboard"}
        </button>
      </form>

      <p className="mt-5 text-center text-[12px] text-muted">
        Wrong role?{" "}
        <Link href={getStartedRoleHref(query)} className="font-semibold text-main underline underline-offset-2">
          Go back
        </Link>
      </p>
    </div>
  );
}

export default function BusinessOnboardingPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <BusinessOnboardingInner />
    </Suspense>
  );
}

function Field({
  label,
  name,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2.5 text-[14px] text-main outline-none transition-colors placeholder:text-hint focus:border-button-ink"
      />
    </label>
  );
}
