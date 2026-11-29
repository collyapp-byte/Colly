import type { Metadata } from "next";
import Link from "next/link";
import { Apple, ArrowUpRight, MessageSquare, Monitor, Smartphone } from "lucide-react";

import { Features } from "@/components/marketing/features";
import { Pricing } from "@/components/marketing/pricing";
import { FAQ } from "@/components/marketing/faq";
import { FounderAndCTA } from "@/components/marketing/founder-and-cta";
import { HomepageJsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_TITLE_DEFAULT } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: SITE_TITLE_DEFAULT,
  absoluteTitle: true,
  description: SITE_DESCRIPTION,
  path: "/",
  keywords: [...SITE_KEYWORDS],
});

export default function MarketingPage() {
  return (
    <>
      <HomepageJsonLd />

      <section className="relative overflow-hidden pb-16 pt-8 sm:pt-12">
        <div className="mx-auto w-full max-w-6xl px-4">
          {/* Pill top nav */}
          <nav
            aria-label="Landing navigation"
            className="mx-auto mb-12 flex w-fit items-center gap-1 rounded-full border border-card-border bg-card-surface px-2 py-1.5 shadow-sm"
          >
            <Link
              href="#about"
              className="rounded-full px-4 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-surface-muted hover:text-main"
            >
              About
            </Link>
            <Link
              href="#contact"
              className="rounded-full px-4 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-surface-muted hover:text-main"
            >
              Contact
            </Link>
            <Link
              href="/get-started"
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-button-ink px-4 py-1.5 text-[12.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.97]"
            >
              Get started
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </nav>

          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-pill-active px-3.5 py-1.5 text-[11.5px] font-semibold text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-[#141413] dark:bg-white" aria-hidden />
                Live chat, AI assistance &amp; customer calls
              </p>
              <h1 className="mt-5 max-w-xl text-[42px] font-semibold leading-[1.05] tracking-[-0.03em] text-main sm:text-[56px]">
                Great support.{" "}
                <span className="text-[#9a9a95] dark:text-[#8c8c86]">Right inside your app.</span>
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted sm:text-[16px]">
                Colly answers customer questions, closes sales and hands the tricky
                ones to you. One calm workspace for chat, AI and your team.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/get-started"
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-button-ink px-7 text-[13.5px] font-semibold text-white transition-all duration-250 hover:opacity-90 active:scale-[0.98]"
                >
                  Get started
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="#downloads"
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-card-border bg-card-surface px-5 text-[13px] font-semibold text-main transition-all duration-250 hover:bg-surface-muted active:scale-[0.98]"
                >
                  <span className="flex items-center gap-1.5 text-muted">
                    <Apple className="h-4 w-4" aria-hidden />
                    <Monitor className="h-4 w-4" aria-hidden />
                    <Smartphone className="h-4 w-4" aria-hidden />
                  </span>
                  Downloads
                </Link>
              </div>
              <p className="mt-4 text-[12px] text-hint">
                Try Startup for three days. No card needed.
              </p>
            </div>

            {/* Workspace preview card */}
            <div className="relative">
              <div className="absolute -inset-6 rounded-[36px] bg-gradient-to-br from-pastel-lavender-from to-pastel-lavender-grey-to opacity-70 blur-2xl" aria-hidden />
              <div className="relative overflow-hidden rounded-[24px] border border-card-border bg-card-surface shadow-card-hover">
                <div className="flex items-center gap-2 border-b border-card-border px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e6e6e1] dark:bg-[#34342f]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e6e6e1] dark:bg-[#34342f]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e6e6e1] dark:bg-[#34342f]" />
                  <span className="ml-2 text-[10.5px] font-medium text-hint">
                    colly.app / inbox
                  </span>
                </div>
                <div className="grid grid-cols-[92px_1fr]">
                  <div className="space-y-1.5 border-r border-card-border bg-surface-muted/60 p-3">
                    <div className="h-6 w-6 rounded-lg bg-avatar" />
                    {["Overview", "Inbox", "Contacts", "Workspace"].map((label, index) => (
                      <div
                        key={label}
                        className={`truncate rounded-lg px-2 py-1 text-[8.5px] font-medium ${
                          index === 1 ? "bg-card-surface text-main" : "text-muted"
                        }`}
                      >
                        {label}
                      </div>
                    ))}
                  </div>
                  <div className="p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-main">Inbox</span>
                      <span className="rounded-full bg-pill-active px-2 py-0.5 text-[8px] text-muted">
                        Open
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-start gap-2">
                        <span className="h-5 w-5 shrink-0 rounded-full bg-pastel-metric-lavender" />
                        <div className="rounded-xl rounded-tl-sm bg-pastel-metric-lavender px-2 py-1.5 text-[8.5px] leading-snug text-[#141413] dark:text-white">
                          Do you have the 32-inch TV in stock?
                        </div>
                      </div>
                      <div className="flex items-start justify-end gap-2">
                        <div className="rounded-xl rounded-tr-sm bg-pill-active px-2 py-1.5 text-[8.5px] leading-snug text-main">
                          Yes, it is available. Want me to reserve one for you?
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="h-5 w-5 shrink-0 rounded-full bg-pastel-metric-peach" />
                        <div className="rounded-xl rounded-tl-sm bg-pastel-metric-peach px-2 py-1.5 text-[8.5px] leading-snug text-[#141413] dark:text-white">
                          Yes please, reserve it.
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 rounded-full border border-card-border px-2 py-1 text-[8px] text-hint">
                      <MessageSquare className="h-2.5 w-2.5" aria-hidden />
                      AI is replying…
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div id="about">
        <Features />
      </div>
      <Pricing />
      <FAQ />
      <div id="downloads">
        <FounderAndCTA signupHref="/get-started" />
      </div>
      <div id="contact" />
    </>
  );
}
