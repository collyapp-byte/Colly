import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  AGENT_SEARCH_PAGES,
  BUSINESS_SEARCH_PAGES,
  filterSearchPages,
  isActiveNavPath,
  workspaceAction,
} from "../lib/nav";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

function source(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

test("isActiveNavPath matches a row, its children and nothing else", () => {
  assert.equal(isActiveNavPath("/dashboard", "/dashboard"), true);
  assert.equal(isActiveNavPath("/conversations/abc", "/conversations"), true);
  assert.equal(isActiveNavPath("/agents/training/react-basics", "/agents/training"), true);

  assert.equal(isActiveNavPath("/conversations", "/dashboard"), false);
  assert.equal(isActiveNavPath("/", "/dashboard"), false);

  assert.equal(isActiveNavPath("/dashboard-archive", "/dashboard"), false);
  assert.equal(isActiveNavPath("/settingsx", "/settings"), false);
});

test("/settings is exact-only, because its children own rows of their own", () => {
  assert.equal(isActiveNavPath("/settings", "/settings"), true);

  for (const child of [
    "/settings/billing",
    "/settings/team",
    "/settings/whatsapp",
    "/settings/qr-code",
  ]) {
    assert.equal(
      isActiveNavPath(child, "/settings"),
      false,
      `${child} must not highlight Settings as well`,
    );
  }

  assert.equal(isActiveNavPath("/settings/team", "/settings/team"), true);
  assert.equal(isActiveNavPath("/settings/team/abc", "/settings/team"), true);
});

test("the rail and tab bar use the calm Overview / Inbox / Contacts nav", () => {
  const sidebar = source("components/dashboard/sidebar.tsx");
  const mobile = source("components/dashboard/mobile-nav.tsx");
  const page = source("app/(dashboard)/dashboard/page.tsx");

  assert.match(sidebar, /\{ label: "Overview", href: "\/dashboard"/);
  assert.match(sidebar, /\{ label: "Inbox", href: "\/conversations"/);
  assert.match(sidebar, /\{ label: "Contacts", href: "\/customers"/);
  assert.match(
    sidebar,
    /\{ label: "Find an agent", href: "\/find-an-agent"/,
  );
  assert.match(sidebar, /Workspace/);
  assert.doesNotMatch(sidebar, /label: "Sell"/);

  assert.match(mobile, /label: "Overview"/);
  assert.match(mobile, /label: "Inbox"/);
  assert.doesNotMatch(mobile, /label: "Sell"/);

  assert.match(page, />\s*Overview\s*</);
  assert.match(page, /Hello, /);
});

test("sidebar renders a flat permanent link list without collapsible accordions", () => {
  const text = source("components/dashboard/sidebar.tsx");

  assert.match(text, /const NAV_ITEMS: NavItem\[\] = \[/);
  assert.doesNotMatch(text, /grid-rows-\[0fr\]/);
  assert.doesNotMatch(text, /grid-rows-\[1fr\]/);
});

test("every navigation surface asks the same helper", () => {
  for (const path of [
    "components/dashboard/sidebar.tsx",
    "components/dashboard/mobile-nav.tsx",
    "components/agents/agent-sidebar.tsx",
  ]) {
    const text = source(path);
    assert.match(
      text,
      /from "@\/lib\/nav"/,
      `${path} must import the shared active-path helper`,
    );
    assert.doesNotMatch(
      text,
      /function isActive(?:Path)?\(/,
      `${path} must not keep a private copy of the active-path rule`,
    );
  }
});

const CHROME = [
  "components/dashboard/mobile-nav.tsx",
  "components/agents/agent-sidebar.tsx",
  "components/agents/agent-shell.tsx",
] as const;

test("navigation chrome is built from semantic tokens, not hardcoded colours", () => {
  for (const path of CHROME) {
    const text = source(path);
    assert.doesNotMatch(
      text,
      /#[0-9a-fA-F]{3,8}\b/,
      `${path} still hardcodes a hex colour instead of a token`,
    );
    assert.doesNotMatch(
      text,
      /\b(?:bg|text|border|divide|ring)-gray-\d{2,3}\b/,
      `${path} still hardcodes the light-only gray palette`,
    );
  }

  const mobile = source("components/dashboard/mobile-nav.tsx");
  for (const token of [
    "bg-colly-tint",
    "text-colly",
    "bg-card-surface",
    "border-card-border",
  ]) {
    assert.match(mobile, new RegExp(token), `mobile nav must use ${token}`);
  }

  for (const token of [
    "bg-pill-active",
    "text-main",
    "bg-card-surface",
    "border-card-border",
  ]) {
    assert.match(
      source("components/agents/agent-sidebar.tsx"),
      new RegExp(token),
      `the agent sidebar must use ${token}`,
    );
  }

  const shell = source("components/agents/agent-shell.tsx");
  assert.match(shell, /bg-card-surface/, "the agent shell must use bg-card-surface");
  assert.match(
    shell,
    /border-card-border/,
    "the agent shell must use border-card-border",
  );
  assert.doesNotMatch(
    shell,
    /bg-\(--background-page\)/,
    "the shell must use the themed background, not the static light page token",
  );
});

test("the chrome keeps the 250ms tactile interactions", () => {
  for (const path of CHROME) {
    const text = source(path);
    assert.match(text, /duration-250/, `${path} lost the 250ms motion clock`);
    assert.match(
      text,
      /active:scale-\[0\.98\]/,
      `${path} lost the press-scale micro-interaction`,
    );
  }
});

test("the agent drawer is a keyboard-accessible modal", () => {
  const shell = source("components/agents/agent-shell.tsx");

  assert.match(shell, /role="dialog"/);
  assert.match(shell, /aria-modal="true"/);
  assert.match(shell, /id="agent-mobile-nav"/);
  assert.match(shell, /aria-controls="agent-mobile-nav"/);

  assert.match(shell, /event\.key === "Escape"/);
  assert.match(shell, /document\.body\.style\.overflow = "hidden"/);
  assert.match(shell, /document\.body\.style\.overflow = previousOverflow/);
  assert.match(shell, /drawerRef\.current\?\.focus\(\)/);
  assert.match(shell, /trigger\?\.focus\(\)/);

  assert.match(shell, /event\.key !== "Tab"/);
  assert.match(shell, /event\.shiftKey && active === first/);

  assert.match(
    shell,
    /drawerRef\.current\.querySelectorAll<HTMLElement>\(\s*"a\[href\], button:not\(\[disabled\]\)",?\s*\)/,
  );
});

test("search indexes the full page list and tolerates WhatsApp misspellings", () => {
  const businessHrefs = new Set(BUSINESS_SEARCH_PAGES.map((page) => page.href));
  for (const href of [
    "/dashboard",
    "/conversations",
    "/customers",
    "/channels",
    "/sales",
    "/products",
    "/bookings",
    "/settings",
    "/settings/team",
    "/settings/billing",
    "/find-an-agent",
    "/settings/qr-code",
    "/settings/web-chat",
    "/ai",
    "/academy",
    "/notifications",
  ]) {
    assert.equal(businessHrefs.has(href), true, `${href} must be searchable`);
  }

  for (const query of ["whatsapp", "whatapp", "wa", "messaging"]) {
    const labels = filterSearchPages(BUSINESS_SEARCH_PAGES, query).map(
      (page) => page.label,
    );
    assert.ok(
      labels.includes("Channels"),
      `"${query}" must find Channels`,
    );
    assert.ok(
      labels.includes("Inbox"),
      `"${query}" must find Inbox`,
    );
  }

  assert.equal(
    filterSearchPages(BUSINESS_SEARCH_PAGES, "booking")[0].label,
    "Bookings",
  );
  assert.ok(
    filterSearchPages(BUSINESS_SEARCH_PAGES, "agent")
      .map((page) => page.label)
      .includes("Find an agent"),
  );

  const agentLabels = AGENT_SEARCH_PAGES.map((page) => page.label);
  for (const label of ["Training", "Certificate", "Referrals", "Wallet"]) {
    assert.ok(agentLabels.includes(label), `${label} must be searchable`);
  }
});

test("both sidebars use the shared search index instead of label-only filtering", () => {
  const ownerSidebar = source("components/dashboard/sidebar.tsx");
  const agentSidebar = source("components/agents/agent-sidebar.tsx");

  assert.match(
    ownerSidebar,
    /filterSearchPages\(BUSINESS_SEARCH_PAGES, search\)/,
  );
  assert.match(
    agentSidebar,
    /filterSearchPages\(AGENT_SEARCH_PAGES, search\)/,
  );

  for (const [name, text] of [
    ["owner sidebar", ownerSidebar],
    ["agent sidebar", agentSidebar],
  ] as const) {
    assert.doesNotMatch(
      text,
      /item\.label\.toLowerCase\(\)\.includes/,
      `${name} still filters labels only`,
    );
    assert.match(text, /item\.description/, `${name} must show the page hint`);
  }
});

test("workspace cards switch to an existing profile in both directions", () => {
  // The agent card is the inactive one on /dashboard.
  assert.deepEqual(workspaceAction("AGENT", true), {
    label: "Switch",
    href: "/agents/dashboard",
    enrol: false,
  });
  assert.deepEqual(workspaceAction("AGENT", false), {
    label: "Enrol",
    href: "/get-started/role?role=agent",
    enrol: true,
  });

  // The business card is the inactive one on /agents.
  assert.deepEqual(workspaceAction("BUSINESS", true), {
    label: "Switch",
    href: "/dashboard",
    enrol: false,
  });
  assert.deepEqual(workspaceAction("BUSINESS", false), {
    label: "Enrol",
    href: "/get-started/role?role=business",
    enrol: true,
  });
});

test("both workspace directions detect the signed-in identity's profiles", () => {
  const modal = source("components/dashboard/workspaces-modal.tsx");
  const dashboardLayout = source("app/(dashboard)/layout.tsx");
  const dashboardShell = source("components/dashboard/dashboard-shell.tsx");
  const dashboardSidebar = source("components/dashboard/sidebar.tsx");
  const agentsLayout = source("app/(agents)/layout.tsx");
  const agentShell = source("components/agents/agent-shell.tsx");
  const agentSidebar = source("components/agents/agent-sidebar.tsx");
  const auth = source("lib/auth.ts");
  const agentAuth = source("lib/agent-auth.ts");

  assert.match(modal, />\s*Switch\s*</);
  assert.match(modal, /\) : !businessAction\.enrol \? \(/);
  assert.match(modal, /\) : !agentAction\.enrol \? \(/);

  // Dashboard view -> agent card: hasAgentProfile drives Switch.
  assert.match(modal, /hasAgent\?: boolean/);
  assert.match(modal, /agentHref\?: string/);
  assert.match(modal, /href=\{agentHref\}/);
  assert.match(modal, /get-started\/role\?role=agent/);
  assert.match(agentAuth, /mode: "insensitive" as const/);
  assert.match(
    dashboardLayout,
    /hasAgentProfile\(user\.supabaseUserId, user\.email\)/,
  );
  assert.match(dashboardShell, /hasAgent=\{hasAgent\}/);
  assert.match(dashboardSidebar, /hasAgent=\{agentProfileAvailable\}/);

  // Agent view -> business card: hasBusinessProfile drives Switch.
  assert.match(modal, /hasBusiness\?: boolean/);
  assert.match(modal, /businessHref\?: string/);
  assert.match(modal, /href=\{businessHref\}/);
  assert.match(modal, /get-started\/role\?role=business/);
  assert.match(auth, /export function businessProfileWhere\(/);
  assert.match(auth, /export async function hasBusinessProfile\(/);
  assert.match(auth, /mode: "insensitive" as const/);
  assert.match(
    agentsLayout,
    /hasBusinessProfile\(agent\.supabaseUserId, agent\.email\)/,
  );
  assert.match(agentShell, /hasBusiness=\{hasBusiness\}/);
  assert.match(agentSidebar, /hasBusiness=\{hasBusiness\}/);
});

test("the trial banner is business-only", () => {
  const agent = source("components/agents/agent-shell.tsx");
  const business = source("components/dashboard/dashboard-shell.tsx");

  assert.doesNotMatch(agent, /Try Startup for three days/);
  assert.doesNotMatch(agent, /Start Free Trial/);
  assert.match(business, /Try Startup for three days/);
  assert.match(business, /Start Free Trial/);
});

test("workspace settings no longer offer local-only appearance controls", () => {
  const drawer = source("components/dashboard/workspace-drawer.tsx");

  for (const label of [
    "Brand ink",
    "Accent surface",
    "Corner radius",
    "Widget height",
    "Changes preview locally",
    "ColorField",
    "SliderField",
  ]) {
    assert.equal(
      drawer.includes(label),
      false,
      `workspace drawer still contains ${label}`,
    );
  }

  assert.match(drawer, /type Tab = "Features" \| "Configurations"/);
  assert.match(drawer, /useState<Tab>\("Features"\)/);
});
