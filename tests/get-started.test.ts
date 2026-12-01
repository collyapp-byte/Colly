import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEMO_AGENT_EMAIL_DOMAIN,
  genuineReferredBusinessWhere,
  isDemoAgentEmail,
  leaderboardAgentWhere,
} from "../lib/agents-types";
import {
  getStartedAuthCallbackUrl,
  getStartedFormHref,
  getStartedHref,
  getStartedRoleHref,
  getStartedVerifyErrorHref,
  getStartedVerifyHref,
  existingProfilePath,
  parseGetStartedRole,
  readGetStartedQuery,
  resolveGetStartedRedirect,
  safeAuthRedirectPath,
  type GetStartedQuery,
} from "../lib/get-started";
import { isPublicRoute } from "../lib/public-routes";
import {
  PRIVATE_PATHS,
  SUPPORT_EMAIL,
  SUPPORT_FAQ_PATH,
  supportPhone,
  supportWhatsApp,
  telHref,
  whatsappHref,
} from "../lib/site";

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

test("existing profiles bypass onboarding for the requested role", () => {
  assert.equal(
    existingProfilePath("agent", { hasAgent: true, hasBusiness: false }),
    "/agents/dashboard",
  );
  assert.equal(
    existingProfilePath("business", { hasAgent: false, hasBusiness: true }),
    "/dashboard",
  );
  assert.equal(
    existingProfilePath("business", { hasAgent: true, hasBusiness: false }),
    null,
  );
  assert.equal(
    existingProfilePath("agent", { hasAgent: false, hasBusiness: true }),
    null,
  );
  assert.equal(
    existingProfilePath(null, { hasAgent: false, hasBusiness: true }),
    "/dashboard",
  );
  assert.equal(
    existingProfilePath(null, { hasAgent: true, hasBusiness: false }),
    "/agents/dashboard",
  );
  assert.equal(
    existingProfilePath(null, { hasAgent: true, hasBusiness: true }),
    "/dashboard",
  );
  assert.equal(
    existingProfilePath(null, { hasAgent: false, hasBusiness: false }),
    null,
  );

  const onboarding = "/get-started/role?role=agent&ref=AG-7";
  assert.equal(
    resolveGetStartedRedirect({
      role: "agent",
      profiles: { hasAgent: true, hasBusiness: false },
      onboardingPath: onboarding,
    }),
    "/agents/dashboard",
  );
  assert.equal(
    resolveGetStartedRedirect({
      role: "business",
      profiles: { hasAgent: false, hasBusiness: true },
      onboardingPath: onboarding,
    }),
    "/dashboard",
  );
  assert.equal(
    resolveGetStartedRedirect({
      role: "agent",
      profiles: { hasAgent: false, hasBusiness: true },
      onboardingPath: onboarding,
    }),
    onboarding,
  );
  assert.equal(
    resolveGetStartedRedirect({
      role: null,
      profiles: { hasAgent: true, hasBusiness: false },
      onboardingPath: onboarding,
    }),
    "/agents/dashboard",
  );
  assert.equal(
    resolveGetStartedRedirect({
      role: null,
      profiles: { hasAgent: false, hasBusiness: false },
      onboardingPath: "https://evil.example",
    }),
    "/get-started/role",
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
  const verifyPage = source("app/(auth)/get-started/verify/page.tsx");
  assert.match(verifyPage, /getStartedHref\(query\)/);
  assert.match(verifyPage, /getStartedRoleHref\(query\)/);
  assert.match(
    source("app/(auth)/get-started/role/page.tsx"),
    /getStartedFormHref\(role, query\)/,
  );
});

test("passwordless onboarding uses six-digit codes and skips setup for existing profiles", () => {
  const entry = source("app/(auth)/get-started/page.tsx");
  assert.match(entry, /signInWithOtp\(\{/);
  assert.match(entry, /shouldCreateUser: true/);
  assert.doesNotMatch(entry, /shouldCreateUser: signup/);
  assert.match(
    entry,
    /emailRedirectTo: getStartedAuthCallbackUrl\(\s*window\.location\.origin,\s*email,\s*query,\s*\)/,
  );
  assert.match(entry, /secure sign-in link or code\./);

  const verify = source("app/(auth)/get-started/verify/page.tsx");
  assert.match(verify, /params\.get\("email"\)/);
  assert.match(verify, /params\.get\("error"\)/);
  assert.match(verify, /Check your email/);
  assert.match(verify, /email \|\| "your email"/);
  assert.match(verify, /Enter the 6-digit code we sent to your email\./);
  assert.doesNotMatch(verify, /click the sign-in link in your email/i);

  assert.match(verify, /Array\(6\)\.fill\(""\)/);
  assert.match(verify, /onPaste=\{handlePaste\}/);
  assert.match(verify, /event\.clipboardData\.getData\("text"\)/);
  assert.match(verify, /refs\.current\[index \+ 1\]\?\.focus\(\)/);
  assert.match(verify, /event\.key === "Backspace"/);
  assert.match(verify, /refs\.current\[index - 1\]\?\.focus\(\)/);
  assert.match(verify, /nextDigits\.every\(Boolean\)/);
  assert.equal(
    (verify.match(/void verify\(nextDigits\.join\(""\)\)/g) ?? []).length,
    2,
  );
  assert.match(verify, /inputMode="numeric"/);
  assert.match(verify, /autoComplete="one-time-code"/);
  assert.match(verify, /aria-label=\{`Digit \$\{index \+ 1\}`\}/);
  assert.match(verify, /Verify Code/);

  assert.match(verify, /function isInvalidOrExpiredOtpError\(message: string\): boolean/);
  assert.match(verify, /verifyOtp\(\{\s*email,\s*token,\s*type: "email"\s*\}\)/);
  assert.match(
    verify,
    /if \(verifyError && isInvalidOrExpiredOtpError\(verifyError\.message\)\)/,
  );
  assert.match(verify, /verifyOtp\(\{\s*email,\s*token,\s*type: "signup"\s*\}\)/);
  assert.doesNotMatch(verify, /type: "magiclink"/);
  assert.match(
    verify,
    /Invalid or expired code\. Check your latest email or request a new one\./,
  );
  assert.match(verify, /params\.get\("next"\)/);
  assert.match(
    verify,
    /safeAuthRedirectPath\(params\.get\("next"\), getStartedRoleHref\(query\)\)/,
  );
  assert.match(verify, /router\.push\(destination\)/);
  assert.match(verify, /router\.refresh\(\)/);
  assert.match(verify, /resolvePostOtpPath\(query\.role, nextPath\)/);

  const postAuth = source("lib/post-auth.ts");
  assert.match(postAuth, /hasAgentProfile\(identity\.id, identity\.email\)/);
  assert.match(postAuth, /hasBusinessProfile\(identity\.id, identity\.email\)/);
  assert.match(postAuth, /resolveGetStartedRedirect\(\{/);
  assert.match(
    source("lib/onboarding-actions.ts"),
    /export async function resolvePostOtpPath\(/,
  );

  assert.doesNotMatch(verify, /Prefer a link\?/i);
  assert.doesNotMatch(verify, /Sign in button in the email/i);
  assert.doesNotMatch(verify, /sign-in link/i);
  assert.match(verify, /Resend email in \$\{cooldown\}s/);
  assert.match(verify, /: "Resend email"/);
  assert.match(verify, /cooldown > 0/);
  assert.match(verify, /Use a different email/);
  assert.match(verify, /getStartedHref\(query\)/);
  assert.match(verify, /signInWithOtp\(\{/);
  assert.match(verify, /shouldCreateUser: true/);
  assert.match(
    verify,
    /emailRedirectTo: getStartedAuthCallbackUrl\(\s*window\.location\.origin,\s*email,\s*query,\s*\)/,
  );
  assert.doesNotMatch(
    verify,
    /Resend code or link|We sent a sign-in link and a 6-digit code|magic-link only/,
  );

  const callback = source("app/auth/callback/route.ts");
  assert.match(callback, /safeAuthRedirectPath\(searchParams\.get\("next"\)\)/);
  assert.match(callback, /exchangeCodeForSession\(code\)/);
  assert.match(callback, /verifyOtp\(\{ token_hash: tokenHash, type \}\)/);
  assert.match(
    callback,
    /readGetStartedQuery\(new URL\(next, appUrl\)\.searchParams\)\.role/,
  );
  assert.match(callback, /postAuthPathForIdentity\(/);
  assert.match(callback, /redirectTo\(destination\)/);
  assert.match(callback, /getStartedVerifyErrorHref\(email, failureQuery\)/);

  for (const path of [
    "app/(auth)/get-started/role/page.tsx",
    "app/(auth)/get-started/agent/page.tsx",
    "app/(auth)/get-started/business/page.tsx",
  ]) {
    assert.match(
      source(path),
      /resolvePostOtpPath\(/,
      `${path} must bypass onboarding for an existing profile`,
    );
  }

  const onboarding = source("lib/onboarding-actions.ts");
  assert.match(onboarding, /sessionEmail\(\)/);
  assert.match(onboarding, /UNUSED_PASSWORD = ""/);
});

test("sitewide footer and get-started cards expose support contact", () => {
  assert.equal(SUPPORT_EMAIL, "getcolly@gmail.com");
  assert.equal(SUPPORT_FAQ_PATH, "/#faq");

  const previousPhone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;
  const previousWhatsapp = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
  try {
    delete process.env.NEXT_PUBLIC_SUPPORT_PHONE;
    delete process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
    assert.equal(supportPhone(), null);
    assert.equal(supportWhatsApp(), null);

    process.env.NEXT_PUBLIC_SUPPORT_PHONE = "+234 800 123 4567";
    assert.equal(supportPhone(), "+234 800 123 4567");
    assert.equal(supportWhatsApp(), "+234 800 123 4567");

    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP = "+234 (0) 800 765 4321";
    assert.equal(supportWhatsApp(), "+234 (0) 800 765 4321");
    assert.equal(telHref("+234 (0) 800 123 4567"), "tel:+2348001234567");
    assert.equal(
      whatsappHref("+234 (0) 800 123 4567"),
      "https://wa.me/2348001234567",
    );
  } finally {
    if (previousPhone === undefined) {
      delete process.env.NEXT_PUBLIC_SUPPORT_PHONE;
    } else {
      process.env.NEXT_PUBLIC_SUPPORT_PHONE = previousPhone;
    }
    if (previousWhatsapp === undefined) {
      delete process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
    } else {
      process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP = previousWhatsapp;
    }
  }

  const footer = source("components/ui/footer.tsx");
  assert.match(footer, /<footer\s+data-print-hide/);
  assert.match(footer, /title="Support"/);
  assert.match(footer, /mailto:\$\{SUPPORT_EMAIL\}/);
  assert.match(footer, /Email support: \{SUPPORT_EMAIL\}/);
  assert.match(footer, /telHref\(phone\)/);
  assert.match(footer, /whatsappHref\(whatsapp\)/);
  assert.match(footer, /href: SUPPORT_FAQ_PATH/);
  assert.match(footer, /lg:grid-cols-5/);

  for (const path of [
    "app/(auth)/get-started/page.tsx",
    "app/(auth)/get-started/verify/page.tsx",
  ]) {
    const page = source(path);
    assert.match(page, /Need help\?\{" "\}/);
    assert.match(page, /href=\{`mailto:\$\{SUPPORT_EMAIL\}`\}/);
    assert.match(page, /Email \{SUPPORT_EMAIL\}/);
  }

  const env = source(".env.example");
  assert.match(env, /^NEXT_PUBLIC_SUPPORT_PHONE=""$/m);
  assert.match(
    env,
    /^NEXT_PUBLIC_SUPPORT_WHATSAPP="" # falls back to NEXT_PUBLIC_SUPPORT_PHONE$/m,
  );
});

test("leaderboard counts only genuine referred signups and excludes demo agents", () => {
  const monthStart = new Date("2026-11-01T00:00:00.000Z");
  const signedUpOwner = {
    supabaseUserId: { not: null },
    email: { not: { endsWith: "@colly.test" } },
  };

  assert.equal(DEMO_AGENT_EMAIL_DOMAIN, "@colly.test");
  assert.equal(isDemoAgentEmail("Aisha.Bello@Colly.Test"), true);
  assert.equal(isDemoAgentEmail("agent@example.com"), false);
  assert.deepEqual(genuineReferredBusinessWhere(monthStart), {
    createdAt: { gte: monthStart },
    users: { some: signedUpOwner },
  });
  assert.deepEqual(genuineReferredBusinessWhere(), {
    users: { some: signedUpOwner },
  });
  assert.deepEqual(leaderboardAgentWhere(), {
    isDemo: false,
    email: { not: { endsWith: "@colly.test" } },
  });

  const route = source("app/api/agents/leaderboard/route.ts");
  assert.match(route, /where: leaderboardAgentWhere\(\)/);
  assert.match(route, /where: genuineReferredBusinessWhere\(monthStart\)/);
  assert.doesNotMatch(
    route,
    /\.filter\(\(entry\) => entry\.referrals > 0 \|\| entry\.totalCommission > 0\)/,
  );
  assert.match(route, /\.slice\(0, 5\)/);

  for (const path of [
    "app/api/agents/me/route.ts",
    "app/api/agents/referrals/route.ts",
  ]) {
    assert.match(source(path), /\.\.\.genuineReferredBusinessWhere\(\)/);
  }

  assert.match(
    source("prisma/schema.prisma"),
    /isDemo\s+Boolean\s+@default\(false\)/,
  );
  const migration = source(
    "prisma/migrations/20261129000000_add_agent_is_demo/migration.sql",
  );
  assert.match(
    migration,
    /ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false/,
  );
  assert.match(migration, /WHERE "email" LIKE '%@colly\.test'/);

  const seed = source("prisma/seed.cjs");
  assert.match(seed, /isDemo: true/);
  assert.match(seed, /data: \{ isDemo: true \}/);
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
      "certificate/route.ts",
      "certificate/pdf/route.ts",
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
