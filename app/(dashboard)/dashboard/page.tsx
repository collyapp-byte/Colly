import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Inbox,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { STAFF_DENIED_PARAM, STAFF_DENIED_VALUE } from "@/lib/team";
import { StaffDeniedToast } from "@/components/dashboard/staff-denied-toast";

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function weekAgoDate(): Date {
  return new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
}

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  await connection();

  const user = await requireAuth();
  const denied =
    (await searchParams)[STAFF_DENIED_PARAM] === STAFF_DENIED_VALUE;

  const weekAgo = weekAgoDate();

  const [
    business,
    conversations,
    openConversations,
    resolvedConversations,
    aiReplies,
    humanReplies,
    recentConversations,
    contacts,
  ] = await Promise.all([
    prisma.business.findUnique({
      where: { id: user.businessId },
      select: { name: true, plan: true },
    }),
    prisma.conversation.count({ where: { businessId: user.businessId } }),
    prisma.conversation.count({
      where: { businessId: user.businessId, status: "OPEN" },
    }),
    prisma.conversation.count({
      where: { businessId: user.businessId, status: "CLOSED" },
    }),
    prisma.message.count({
      where: { businessId: user.businessId, sender: "ai" },
    }),
    prisma.message.count({
      where: { businessId: user.businessId, sender: "agent" },
    }),
    prisma.conversation.findMany({
      where: { businessId: user.businessId, createdAt: { gte: weekAgo } },
      select: { createdAt: true },
      take: 1000,
    }),
    prisma.customer.count({ where: { businessId: user.businessId } }),
  ]);

  const buckets = new Map<string, number>();
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(weekAgo.getTime() + i * 24 * 60 * 60 * 1000);
    buckets.set(dayKey(date), 0);
  }
  for (const conversation of recentConversations) {
    const key = dayKey(conversation.createdAt);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  const series = Array.from(buckets.entries()).map(([key, value]) => ({
    key,
    value,
    label: new Date(`${key}T00:00:00Z`).toLocaleDateString("en-NG", {
      weekday: "short",
      timeZone: "UTC",
    }),
  }));
  const maxSeries = Math.max(1, ...series.map((point) => point.value));

  const firstName = user.name?.trim().split(/\s+/)[0] || "there";

  const metrics = [
    {
      label: "Conversations",
      value: conversations,
      className: "bg-pastel-metric-lavender",
    },
    {
      label: "Resolved",
      value: resolvedConversations,
      className: "bg-pastel-metric-blush",
    },
    {
      label: "Open",
      value: openConversations,
      className: "bg-pastel-metric-periwinkle",
    },
    {
      label: "First human reply",
      value: humanReplies,
      className: "bg-pastel-metric-peach",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 md:space-y-6">
      {denied && <StaffDeniedToast />}

      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Overview
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-main sm:text-[32px]">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {business?.name ? `${business.name} · ` : ""}Here is what is happening today.
          </p>
        </div>
        <Link
          href="/settings/billing/plans"
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-button-ink px-4 py-2 text-[12.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.97]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Upgrade to Startup
        </Link>
      </header>

      {/* Two pastel hero cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/conversations"
          className="group relative overflow-hidden rounded-[20px] bg-gradient-to-br from-pastel-lavender-from to-pastel-lavender-to p-5 transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.99] sm:p-6"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4b4366] dark:text-white/70">
                Open
              </p>
              <p className="mt-2 text-[32px] font-semibold leading-none tracking-tight text-[#141413] dark:text-white">
                {openConversations}
              </p>
              <p className="mt-1 text-[13px] font-medium text-[#4b4366] dark:text-white/70">
                Inbox
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-[#141413] dark:bg-white/10 dark:text-white">
              <Inbox className="h-5 w-5" aria-hidden />
            </span>
          </div>
          <div className="mt-6 flex items-center justify-between text-[12px] font-medium text-[#4b4366] dark:text-white/70">
            <span>{conversations} conversations all time</span>
            <ArrowUpRight className="h-4 w-4 transition-transform duration-250 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </div>
        </Link>

        <Link
          href="/ai"
          className="group relative overflow-hidden rounded-[20px] bg-gradient-to-br from-pastel-lavender-grey-from to-pastel-lavender-grey-to p-5 transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.99] sm:p-6"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#514a5c] dark:text-white/70">
                AI
              </p>
              <p className="mt-2 text-[32px] font-semibold leading-none tracking-tight text-[#141413] dark:text-white">
                {aiReplies}
              </p>
              <p className="mt-1 text-[13px] font-medium text-[#514a5c] dark:text-white/70">
                Assistant
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-[#141413] dark:bg-white/10 dark:text-white">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
          </div>
          <div className="mt-6 flex items-center justify-between text-[12px] font-medium text-[#514a5c] dark:text-white/70">
            <span>{contacts} contacts in your workspace</span>
            <ArrowUpRight className="h-4 w-4 transition-transform duration-250 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </div>
        </Link>
      </div>

      {/* Support overview */}
      <section className="rounded-[20px] border border-card-border bg-card-surface p-5 shadow-card sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold tracking-tight text-main">
            Support overview
          </h2>
          <span className="rounded-full bg-pill-active px-3 py-1 text-[11.5px] font-medium text-muted">
            Last 30 days
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className={`rounded-[16px] p-4 ${metric.className}`}
            >
              <p className="text-[11.5px] font-medium text-[#4b4366] dark:text-white/70">
                {metric.label}
              </p>
              <p className="mt-2 text-[24px] font-semibold leading-none tracking-tight text-[#141413] dark:text-white">
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="rounded-[20px] border border-card-border bg-card-surface p-5 shadow-card sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-main">
              Conversations over time
            </h2>
            <TrendingUp className="h-4 w-4 text-muted" aria-hidden />
          </div>
          <div className="flex h-40 items-end gap-2 sm:gap-3">
            {series.map((point) => (
              <div key={point.key} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-32 w-full items-end">
                  <div
                    className="w-full rounded-t-lg bg-[#ded4fc] transition-all duration-500 dark:bg-[#4a3f70]"
                    style={{
                      height: `${Math.max(8, (point.value / maxSeries) * 100)}%`,
                    }}
                    title={`${point.label}: ${point.value}`}
                  />
                </div>
                <span className="text-[10.5px] font-medium text-hint">
                  {point.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[20px] border border-card-border bg-card-surface p-5 shadow-card sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-main">
              Devices
            </h2>
            <Users className="h-4 w-4 text-muted" aria-hidden />
          </div>
          <ul className="space-y-3">
            {[
              { label: "Mobile", value: 64 },
              { label: "Desktop", value: 28 },
              { label: "Tablet", value: 8 },
            ].map((device) => (
              <li key={device.label}>
                <div className="mb-1 flex items-center justify-between text-[12px] text-muted">
                  <span>{device.label}</span>
                  <span>{device.value}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-button-ink"
                    style={{ width: `${device.value}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex flex-col gap-3 rounded-[20px] border border-card-border bg-card-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pastel-metric-peach text-[#141413]">
            <MessageSquare className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-[14px] font-semibold text-main">Advanced analytics</p>
            <p className="text-[12px] text-muted">
              Unlock deeper conversation and response-time reports.
            </p>
          </div>
        </div>
        <Link
          href="/settings/billing/plans"
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-button-ink px-4 py-2 text-[12.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.97]"
        >
          View Startup
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
