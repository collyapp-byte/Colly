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
  completeAgentOnboarding,
  resolvePostOtpPath,
} from "@/lib/onboarding-actions";
import { INITIAL_AUTH_STATE } from "@/lib/auth-form";
import { NIGERIAN_STATES } from "@/lib/nigerian-states";

function AgentOnboardingInner() {
  const router = useRouter();
  const query = readGetStartedQuery(useSearchParams());
  const [state, formAction, pending] = useActionState(
    completeAgentOnboarding,
    INITIAL_AUTH_STATE,
  );
  const agentFormHref = getStartedFormHref("agent", query);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const destination = await resolvePostOtpPath("agent", agentFormHref);
        if (active && destination !== agentFormHref) router.replace(destination);
      } catch (err) {
        console.error("[get-started] agent guard:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [agentFormHref, router]);

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        Colly Agent
      </p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-main">
        Join the Agent Programme
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        Train, get certified and earn 15% commission on referrals.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        <label className="block">
          <span className="text-[12px] font-medium text-muted">Full name</span>
          <input
            name="fullName"
            required
            placeholder="Chidi Okeke"
            className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2.5 text-[14px] text-main outline-none transition-colors placeholder:text-hint focus:border-button-ink"
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-medium text-muted">Phone number</span>
          <input
            name="phone"
            type="tel"
            required
            placeholder="0801 234 5678"
            className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2.5 text-[14px] text-main outline-none transition-colors placeholder:text-hint focus:border-button-ink"
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-medium text-muted">Location / State</span>
          <select
            name="state"
            required
            defaultValue=""
            className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2.5 text-[14px] text-main outline-none transition-colors focus:border-button-ink"
          >
            <option value="" disabled>
              Select your state
            </option>
            {NIGERIAN_STATES.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </label>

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
          {pending ? "Creating agent account…" : "Enter training"}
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

export default function AgentOnboardingPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <AgentOnboardingInner />
    </Suspense>
  );
}
