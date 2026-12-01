"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase, GraduationCap } from "lucide-react";
import {
  getStartedFormHref,
  getStartedRoleHref,
  readGetStartedQuery,
  type GetStartedRole,
} from "@/lib/get-started";
import { resolvePostOtpPath } from "@/lib/onboarding-actions";

function RoleSelectionInner() {
  const router = useRouter();
  const query = readGetStartedQuery(useSearchParams());
  const [role, setRole] = useState<GetStartedRole>(() => query.role ?? "business");
  const roleHref = getStartedRoleHref(query);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const destination = await resolvePostOtpPath(query.role, roleHref);
        if (active && destination !== roleHref) router.replace(destination);
      } catch (err) {
        console.error("[get-started] role guard:", err);
      }
    })();
    return () => {
      active = false;
    };
  }, [query.role, roleHref, router]);

  return (
    <div className="rounded-[24px] border border-card-border bg-card-surface p-7 shadow-card sm:p-9">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        One last step
      </p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-main">
        How will you use Colly?
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        Pick a role. You can add the other later from your workspace switcher.
      </p>

      <div className="mt-6 grid gap-3">
        <RoleCard
          active={role === "business"}
          title="Business Owner"
          body="Answer customers, close sales and manage your team."
          icon={<Briefcase className="h-5 w-5" aria-hidden />}
          onClick={() => setRole("business")}
        />
        <RoleCard
          active={role === "agent"}
          title="Colly Agent"
          body="Train, get certified and earn referral commissions."
          icon={<GraduationCap className="h-5 w-5" aria-hidden />}
          onClick={() => setRole("agent")}
        />
      </div>

      <button
        type="button"
        onClick={() => router.push(getStartedFormHref(role, query))}
        className="mt-6 h-12 w-full rounded-full bg-button-ink text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98]"
      >
        Continue
      </button>
    </div>
  );
}

export default function RoleSelectionPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-[24px] border border-card-border bg-card-surface" />}>
      <RoleSelectionInner />
    </Suspense>
  );
}

function RoleCard({
  active,
  title,
  body,
  icon,
  onClick,
}: {
  active: boolean;
  title: string;
  body: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-250 active:scale-[0.99] ${
        active
          ? "border-button-ink bg-pill-active"
          : "border-card-border hover:bg-surface-muted"
      }`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card-surface text-main">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-main">{title}</span>
        <span className="mt-0.5 block text-[12px] text-muted">{body}</span>
      </span>
      <span
        className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          active ? "border-button-ink bg-button-ink" : "border-card-border"
        }`}
        aria-hidden
      >
        {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
    </button>
  );
}
