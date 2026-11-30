import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

function source(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

test("course badge stays presentational", () => {
  assert.doesNotMatch(source("components/agents/course-badge.tsx"), /^\s*"use client"/m);
});

test("agent sidebar uses agent info from the layout instead of a mount fetch", () => {
  const sidebar = source("components/agents/agent-sidebar.tsx");
  const shell = source("components/agents/agent-shell.tsx");
  const layout = source("app/(agents)/layout.tsx");

  assert.ok(!sidebar.includes("/api/agents/me"));
  assert.ok(sidebar.includes("agent: AgentSidebarInfo"));
  assert.ok(shell.includes("<AgentSidebar agent={agent}"));
  assert.ok(
    layout.includes("agent={{ fullName: agent.fullName, agentNumber: agent.agentNumber }}"),
  );
});

test("lesson markdown is loaded on demand", () => {
  const lesson = source(
    "app/(agents)/agents/training/[courseSlug]/[lessonSlug]/page.tsx",
  );
  const markdown = source("components/agents/lesson-markdown.tsx");

  assert.ok(lesson.includes('import dynamic from "next/dynamic"'));
  assert.ok(lesson.includes('import("@/components/agents/lesson-markdown")'));
  assert.ok(!lesson.includes('import ReactMarkdown from "react-markdown"'));
  assert.ok(!lesson.includes('import remarkGfm from "remark-gfm"'));
  assert.ok(markdown.includes('import ReactMarkdown from "react-markdown"'));
  assert.ok(markdown.includes('import remarkGfm from "remark-gfm"'));
});

test("agent training uses a static poster instead of the book Lottie", () => {
  const training = source("app/(agents)/agents/training/page.tsx");

  assert.ok(!training.includes("book-loading.json"));
  assert.ok(!training.includes("components/ui/lottie"));
  assert.ok(training.includes("BookOpen"));
});

test("get-started keeps OTP, magic-link, resend, and role handling", () => {
  const entry = source("app/(auth)/get-started/page.tsx");
  const verify = source("app/(auth)/get-started/verify/page.tsx");

  assert.ok(entry.includes("supabase.auth.signInWithOtp"));
  assert.ok(entry.includes("getStartedAuthCallbackUrl"));
  assert.ok(entry.includes("readGetStartedQuery"));
  assert.ok(verify.includes("supabase.auth.verifyOtp"));
  assert.ok(verify.includes('type: "signup"'));
  assert.ok(verify.includes("async function resend()"));
  assert.ok(verify.includes("readGetStartedQuery(params)"));
});
