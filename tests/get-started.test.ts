import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  getStartedAuthCallbackUrl,
  getStartedFormHref,
  getStartedHref,
  getStartedRoleHref,
  getStartedVerifyErrorHref,
  getStartedVerifyHref,
  parseGetStartedRole,
  readGetStartedQuery,
  safeAuthRedirectPath,
  type GetStartedQuery,
} from "../lib/get-started";
import { isPublicRoute } from "../lib/public-routes";
import { PRIVATE_PATHS } from "../lib/site";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

function source(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

function sourceFiles(directory: string): string[] {
  const absolute = join(ROOT, directory);
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(relative);
    return /\.(ts|tsx)$/.test(entry.name) ? [relative] : [];
  });
}

test("get-started query parsing whitelists role, industry, plan and ref", () => {
  assert.equal(parseGetStartedRole("agent"), "agent");
  assert.equal(parseGetStartedRole("business"), "business");
  assert.equal(parseGetStartedRole(["business", "agent"]), "business");
  assert.equal(parseGetStartedRole("owner"), null);

  assert.deepEqual(
    readGetStartedQuery({
      role: "agent",
      industry: " Hotel ",
      plan: "blue",
      ref: "  AG-42  ",
    }),
    { role: "agent", industry: "hotel", plan: "blue", ref: "AG-42" },
  );

  assert.deepEqual(
    readGetStartedQuery(
      new URLSearchParams(
        "role=business&industry=service&plan=free&ref=AG-7&extra=ignored",
      ),
    ),
    { role: "business", industry: "services", plan: null, ref: "AG-7" },
  );
});

test("get-started hrefs preserve conversion params without leaking unknown values", () => {
  assert.equal(
    getStartedHref({
      role: "business",
      industry: "hotel",
      plan: "green",
      ref: "AG-42",
    }),
    "/get-started?role=business&industry=hotel&plan=green&ref=AG-42",
  );
  assert.equal(
    getStartedVerifyHref("ada@example.com", {
      role: "agent",
      ref: "AG-42",
    }),
    "/get-started/verify?email=ada%40example.com&role=agent&ref=AG-42",
  );
  assert.equal(
    getStartedRoleHref({ industry: "hotel", plan: "blue" }),
    "/get-started/role?industry=hotel&plan=blue",
  );
  assert.equal(getStartedFormHref("agent"), "/get-started/agent");

  assert.equal(
    getStartedHref({
      role: "owner",
      plan: "free",
      ref: "x".repeat(100),
    } as unknown as Partial<GetStartedQuery>),
    `/get-started?ref=${"x".repeat(64)}`,
  );
});

test("auth callback URLs and redirect targets stay on this app", () => {
  assert.equal(
    safeAuthRedirectPath("/get-started/role?role=agent&ref=AG-7"),
    "/get-started/role?role=agent&ref=AG-7",
  );
  assert.equal(safeAuthRedirectPath("https://evil.example"), "/dashboard");
  assert.equal(safeAuthRedirectPath("//evil.example"), "/dashboard");
  assert.equal(safeAuthRedirectPath("/\\evil.example"), "/dashboard");
  assert.equal(safeAuthRedirectPath(null, "/get-started"), "/get-started");

  assert.equal(
    getStartedAuthCallbackUrl("https://colly.com.ng", "ada@example.com", {
      role: "business",
      ref: "AG-42",
    }),
    "https://colly.com.ng/auth/callback?next=%2Fget-started%2Frole%3Frole%3Dbusiness%26ref%3DAG-42&email=ada%40example.com",
  );
  assert.equal(
    getStartedVerifyErrorHref("ada@example.com", {
      role: "business",
      ref: "AG-42",
    }),
    "/get-started/verify?email=ada%40example.com&role=business&ref=AG-42&error=link",
  );
});

test("legacy auth pages redirect into get-started and keep the query", () => {
  for (const path of [
    "app/(auth)/login/page.tsx",
    "app/(auth)/signup/page.tsx",
  ]) {
    const page = source(path);
    assert.match(page, /await connection\(\);/);
    assert.match(
      page,
      /redirect\(getStartedHref\(readGetStartedQuery\(await searchParams\)\)\)/,
      `${path} must redirect through the shared helper`,
    );
  }

  assert.match(
    source("app/(auth)/get-started/page.tsx"),
    /getStartedVerifyHref\(email, query\)/,
  );
  assert.match(
    source("app/(auth)/get-started/verify/page.tsx"),
    /getStartedHref\(query\)/,
  );
  assert.match(
    source("app/(auth)/get-started/role/page.tsx"),
    /getStartedFormHref\(role, query\)/,
  );
});

test("passwordless onboarding is magic-link only", () => {
  const entry = source("app/(auth)/get-started/page.tsx");
  assert.match(entry, /signInWithOtp\(\{/);
  assert.match(
    entry,
    /emailRedirectTo: getStartedAuthCallbackUrl\(\s*window\.location\.origin,\s*email,\s*query,\s*\)/,
  );
  assert.match(entry, /secure sign-in link\./);
  assert.doesNotMatch(entry, /sign-in link or code/);

  const verify = source("app/(auth)/get-started/verify/page.tsx");
  assert.match(verify, /params\.get\("email"\)/);
  assert.match(verify, /params\.get\("error"\)/);
  assert.match(verify, /Check your email/);
  assert.match(verify, /email \|\| "your email"/);
  assert.match(verify, /click the sign-in link/);
  assert.match(verify, /Spam or Promotions/);
  assert.match(verify, /Resend sign-in link/);
  assert.match(verify, /cooldown > 0/);
  assert.match(verify, /Use a different email/);
  assert.match(verify, /getStartedHref\(query\)/);
  assert.match(verify, /signInWithOtp\(\{/);
  assert.match(
    verify,
    /emailRedirectTo: getStartedAuthCallbackUrl\(\s*window\.location\.origin,\s*email,\s*query,\s*\)/,
  );
  assert.doesNotMatch(
    verify,
    /verifyOtp|one-time-code|Security Check|Verify Code|Digit \$\{|Array\(6\)|six-digit/i,
  );

  const callback = source("app/auth/callback/route.ts");
  assert.match(callback, /safeAuthRedirectPath\(searchParams\.get\("next"\)\)/);
  assert.match(callback, /exchangeCodeForSession\(code\)/);
  assert.match(callback, /verifyOtp\(\{ token_hash: tokenHash, type \}\)/);
  assert.match(callback, /getStartedVerifyErrorHref\(email, failureQuery\)/);

  const onboarding = source("lib/onboarding-actions.ts");
  assert.match(onboarding, /sessionEmail\(\)/);
  assert.match(onboarding, /UNUSED_PASSWORD = ""/);
});

test("get-started is reachable anonymously but stays out of search results", () => {
  assert.equal(isPublicRoute("/get-started"), true);
  assert.equal(isPublicRoute("/get-started/verify"), true);
  assert.equal(isPublicRoute("/get-started/role"), true);
  assert.equal(isPublicRoute("/get-started/business"), true);
  assert.equal(isPublicRoute("/get-started/agent"), true);
  assert.ok(PRIVATE_PATHS.includes("/get-started"));
});

test("app links and redirects no longer point at the legacy auth pages", () => {
  const legacyNavigation =
    /(?:href|to)\s*=\s*["']\/(?:signup|login|agents\/signup|agents\/login)(?:[?"']|$)|(?:redirect|push|replace)\(["']\/(?:signup|login|agents\/signup|agents\/login)(?:[?"']|$)/;

  for (const directory of ["app", "components", "lib"]) {
    for (const path of sourceFiles(directory)) {
      const text = source(path);
      assert.doesNotMatch(
        text,
        legacyNavigation,
        `${path} still links to a legacy auth page`,
      );
    }
  }
});

test("request-time API GET handlers call connection() before reading request state", () => {
  const paths = [
    ...[
      "training/route.ts",
      "training/[courseSlug]/route.ts",
      "training/[courseSlug]/[lessonSlug]/route.ts",
      "badges/route.ts",
      "badges/[courseSlug]/svg/route.ts",
      "badges/[courseSlug]/png/route.ts",
      "certificate/route.ts",
      "certificate/pdf/route.ts",
      "certificate/badge/route.ts",
      "me/route.ts",
      "referrals/route.ts",
      "bank-details/route.ts",
      "final-exam/route.ts",
      "leaderboard/route.ts",
    ].map((path) => `app/api/agents/${path}`),
    "app/api/reports/weekly/route.ts",
    "app/api/sales/today/route.ts",
    "app/api/conversations/route.ts",
    "app/api/customers/route.ts",
    "app/api/billing/usage/route.ts",
    "app/api/billing/transactions/route.ts",
  ];

  for (const path of paths) {
    const text = source(path);
    const getCount = (text.match(/export async function GET\b/g) ?? []).length;
    const connectionCount = (text.match(/await connection\(\);/g) ?? []).length;
    assert.ok(getCount > 0, `${path} must export a GET handler`);
    assert.match(text, /import \{ connection \} from "next\/server";/);
    assert.equal(
      connectionCount,
      getCount,
      `${path} must call connection() in every GET handler`,
    );
    assert.doesNotMatch(
      text,
      /export const dynamic\s*=/,
      `${path} must not reintroduce the removed force-dynamic config`,
    );
  }
});
