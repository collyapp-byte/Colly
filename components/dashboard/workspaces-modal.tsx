"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check, Plus, X } from "lucide-react";
import { workspaceAction, type WorkspaceRole } from "@/lib/nav";

type Role = WorkspaceRole;

type WorkspacesModalProps = {
  open: boolean;
  onClose: () => void;
  name: string;
  email?: string;
  role: Role;
  businessName?: string;
  agentNumber?: string;
  hasBusiness?: boolean;
  businessHref?: string;
  hasAgent?: boolean;
  agentHref?: string;
};

function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function WorkspacesModal({
  open,
  onClose,
  name,
  email,
  role,
  businessName,
  agentNumber,
  hasBusiness = false,
  businessHref = "/dashboard",
  hasAgent = false,
  agentHref = "/agents/dashboard",
}: WorkspacesModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cardRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const businessActive = role === "BUSINESS";
  const agentActive = role === "AGENT";
  const businessAction = workspaceAction("BUSINESS", hasBusiness, businessHref);
  const agentAction = workspaceAction("AGENT", hasAgent, agentHref);

  return (
    <div
      data-print-hide
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close workspaces"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px]"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspaces-title"
        tabIndex={-1}
        className="animate-in relative w-full max-w-[440px] rounded-[24px] border border-card-border bg-card-surface p-5 shadow-card-hover focus:outline-none"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2
              id="workspaces-title"
              className="text-lg font-semibold tracking-tight text-main"
            >
              Workspaces
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {email || "Switch between your Colly accounts."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.94]"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-2">
          <div
            className={`flex items-center gap-3 rounded-2xl px-3 py-3 ${
              businessActive ? "bg-surface-muted" : "border border-card-border"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-avatar text-[12px] font-semibold text-white">
              {initials(businessName || name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium text-main">
                {businessName || "Business workspace"}
              </span>
              <span className="block text-[11.5px] text-muted">
                Business Owner
              </span>
            </span>
            {businessActive ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-button-ink text-white">
                <Check className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Active workspace</span>
              </span>
            ) : !businessAction.enrol ? (
              <Link
                href={businessHref}
                onClick={onClose}
                className="rounded-full border border-card-border px-2.5 py-1 text-[11px] font-semibold text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.97]"
              >
                Switch
              </Link>
            ) : (
              <Link
                href="/get-started/role?role=business"
                onClick={onClose}
                className="flex items-center gap-1 rounded-full border border-card-border px-2.5 py-1 text-[11px] font-semibold text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.97]"
              >
                <Plus className="h-3 w-3" aria-hidden /> Enrol
              </Link>
            )}
          </div>

          <div
            className={`flex items-center gap-3 rounded-2xl px-3 py-3 ${
              agentActive ? "bg-surface-muted" : "border border-card-border"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-avatar text-[12px] font-semibold text-white">
              {initials(name || "Agent")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium text-main">
                {agentActive ? name : "Colly Agent"}
              </span>
              <span className="block text-[11.5px] text-muted">
                {agentActive ? agentNumber || "Agent Account" : "Training, referrals and payouts"}
              </span>
            </span>
            {agentActive ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-button-ink text-white">
                <Check className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Active workspace</span>
              </span>
            ) : !agentAction.enrol ? (
              <Link
                href={agentHref}
                onClick={onClose}
                className="rounded-full border border-card-border px-2.5 py-1 text-[11px] font-semibold text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.97]"
              >
                Switch
              </Link>
            ) : (
              <Link
                href="/get-started/role?role=agent"
                onClick={onClose}
                className="flex items-center gap-1 rounded-full border border-card-border px-2.5 py-1 text-[11px] font-semibold text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.97]"
              >
                <Plus className="h-3 w-3" aria-hidden /> Enrol
              </Link>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-[11.5px] text-hint">
          {role === "BUSINESS" && hasAgent
            ? "Switching keeps your business workspace open."
            : role === "AGENT" && hasBusiness
              ? "Switching keeps your agent workspace open."
              : "One account can hold both roles. Enrolling keeps your current workspace."}
        </p>
      </div>
    </div>
  );
}
