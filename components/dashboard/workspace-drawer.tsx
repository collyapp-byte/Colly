"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Building2,
  Code2,
  CreditCard,
  FolderOpen,
  Headphones,
  LayoutGrid,
  Lightbulb,
  Palette,
  Settings2,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

const WORKSPACE_LINKS = [
  { label: "Widget settings", href: "/settings/web-chat", icon: Palette },
  { label: "Team directory", href: "/settings/team", icon: Users },
  { label: "Call system", href: "/settings/ai-line", icon: Headphones },
  { label: "AI agents", href: "/ai", icon: Bot },
  { label: "Developer", href: "/settings/web-chat", icon: Code2 },
  { label: "Billing & credits", href: "/settings/billing", icon: CreditCard },
  { label: "Cloud files", href: "/products", icon: FolderOpen },
  { label: "Profile & organization", href: "/settings", icon: Building2 },
  { label: "Request features", href: "/settings", icon: Lightbulb },
];

type Tab = "Appearance" | "Features" | "Configurations";

type WorkspaceLink = { label: string; href: string; icon: LucideIcon };

export function WorkspaceDrawer({
  open,
  onClose,
  links = WORKSPACE_LINKS,
  subtitle = "Manage your team and tools",
}: {
  open: boolean;
  onClose: () => void;
  links?: WorkspaceLink[];
  subtitle?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("Appearance");
  const [brand, setBrand] = useState("#141413");
  const [accent, setAccent] = useState("#DED4FC");
  const [radius, setRadius] = useState(16);
  const [density, setDensity] = useState(40);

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

  return (
    <div
      data-print-hide
      className="fixed inset-0 z-[65] flex items-center justify-center p-3 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close workspace settings"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/35 backdrop-blur-[2px]"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="Workspace settings"
        tabIndex={-1}
        className="animate-in relative grid max-h-[90vh] w-full max-w-[980px] grid-cols-1 overflow-hidden rounded-[24px] border border-card-border bg-card-surface shadow-card-hover focus:outline-none md:grid-cols-[280px_1fr]"
      >
        <div className="hidden flex-col border-r border-card-border bg-surface-muted p-4 md:flex">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[15px] font-semibold text-main">Workspace</p>
              <p className="text-[11.5px] text-muted">{subtitle}</p>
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
          <nav className="flex-1 space-y-0.5 overflow-y-auto pr-1">
            {links.map(({ label, href, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                onClick={onClose}
                className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.98]"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                <span className="truncate">{label}</span>
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12.5px] font-medium text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.98]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to overview
          </button>
        </div>

        <div className="flex min-h-0 flex-col overflow-y-auto p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Workspace
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-main">
                App Settings
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-full bg-button-ink px-3.5 py-1.5 text-[12px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.97]"
              >
                Preview widget
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-card-border text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.94] md:hidden"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-1.5">
            {(["Appearance", "Features", "Configurations"] as Tab[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                aria-pressed={tab === item}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-250 active:scale-[0.97] ${
                  tab === item
                    ? "bg-pill-active text-main"
                    : "text-muted hover:bg-surface-muted hover:text-main"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {tab === "Appearance" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <ColorField
                  label="Brand ink"
                  value={brand}
                  onChange={setBrand}
                  onReset={() => setBrand("#141413")}
                />
                <ColorField
                  label="Accent surface"
                  value={accent}
                  onChange={setAccent}
                  onReset={() => setAccent("#DED4FC")}
                />
              </div>
              <SliderField
                label="Corner radius"
                value={radius}
                min={0}
                max={28}
                suffix="px"
                onChange={setRadius}
                onReset={() => setRadius(16)}
              />
              <SliderField
                label="Widget height"
                value={density}
                min={20}
                max={80}
                suffix="%"
                onChange={setDensity}
                onReset={() => setDensity(40)}
              />
            </div>
          )}

          {tab === "Features" && (
            <div className="space-y-3">
              {[
                "Let the AI answer customer questions",
                "Hand off to a human when asked",
                "Send payment links in chat",
                "Show product recommendations",
              ].map((label, index) => (
                <label
                  key={label}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-card-border px-4 py-3 text-[13px] text-main"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    defaultChecked={index < 3}
                    className="h-4 w-4 rounded border-card-border"
                  />
                </label>
              ))}
            </div>
          )}

          {tab === "Configurations" && (
            <div className="space-y-4">
              <UnderlineField label="Workspace name" defaultValue="Colly workspace" />
              <UnderlineField label="Support email" defaultValue="support@colly.test" />
              <UnderlineField label="Default channel" defaultValue="Web Chat" />
            </div>
          )}

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-card-border pt-5">
            <span className="flex items-center gap-1.5 text-[11.5px] text-hint">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Changes preview locally
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-button-ink px-4 py-2 text-[12.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.97]"
            >
              Save settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
  onReset,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onReset: () => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[12px] font-medium text-muted">{label}</span>
        <button
          type="button"
          onClick={onReset}
          className="text-[11px] font-medium text-muted underline underline-offset-2 hover:text-main"
        >
          Reset color
        </button>
      </div>
      <div className="flex items-center gap-2 border-b border-card-border pb-1.5">
        <label className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-card-border">
          <span
            className="absolute inset-0"
            style={{ backgroundColor: value }}
            aria-hidden
          />
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={`${label} colour picker`}
          />
        </label>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full bg-transparent text-[13px] font-medium uppercase text-main outline-none"
          aria-label={`${label} hex value`}
        />
      </div>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
  onReset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[12px] font-medium text-muted">{label}</span>
        <button
          type="button"
          onClick={onReset}
          className="text-[11px] font-medium text-muted underline underline-offset-2 hover:text-main"
        >
          Reset
        </button>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-1.5 w-full cursor-pointer accent-[var(--button-ink)]"
          aria-label={label}
        />
        <span className="w-12 shrink-0 text-right text-[12px] text-muted">
          {value}
          {suffix}
        </span>
      </div>
    </div>
  );
}

function UnderlineField({
  label,
  defaultValue,
}: {
  label: string;
  defaultValue: string;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <input
        defaultValue={defaultValue}
        className="mt-1 w-full border-0 border-b border-card-border bg-transparent px-0 py-2 text-[13.5px] text-main outline-none focus:border-button-ink"
      />
    </label>
  );
}

export function WorkspaceTrigger({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.98]"
    >
      <LayoutGrid className="h-4 w-4 text-muted" aria-hidden />
      {children}
      <Settings2 className="ml-auto h-3.5 w-3.5 text-hint" aria-hidden />
    </button>
  );
}
