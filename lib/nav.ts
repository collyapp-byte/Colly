/**
 * Active-route matching for the navigation chrome (dashboard sidebar, the
 * mobile tab bar and the agent sidebar).
 *
 * A row stays highlighted on its own nested pages — `/conversations/abc`
 * lights up `/conversations` — because a parent is what the visitor clicked.
 * `/settings` is the deliberate exception: its sub-pages (`/settings/billing`,
 * `/settings/team`, …) each have their own row, so a prefix match there would
 * highlight two items at once.
 *
 * One helper for all three surfaces, so the desktop rail, the phone tab bar
 * and the agent menu can never disagree about where the visitor is.
 * `activeSectionId()` builds on the same rule to answer which collapsible
 * group a page belongs to — the dashboard rail's exclusive accordion.
 */

/** Hrefs that only match themselves, never their children. */
const EXACT_ONLY_HREFS: ReadonlySet<string> = new Set(["/settings"]);

export function isActiveNavPath(pathname: string, href: string): boolean {
  if (EXACT_ONLY_HREFS.has(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The minimum a collapsible navigation group must expose to be grouped. */
export type NavSectionLike = {
  id: string;
  items: ReadonlyArray<{ href: string }>;
};

/**
 * The id of the first group that owns `pathname`, or `null` when the visitor
 * is on a page no group lists (a billing screen, a detail page nobody links).
 *
 * The dashboard sidebar's accordion seeds itself with this, so the group the
 * visitor is actually inside is the one that starts expanded and every other
 * group starts folded. Groups arrive pre-filtered by the caller, because a
 * staff member must never have the rail unfold onto an owner-only row.
 */
export function activeSectionId(
  pathname: string,
  sections: ReadonlyArray<NavSectionLike>,
): string | null {
  // Root path "/" defaults to the "manage" section for the dashboard accordion.
  if (pathname === "/") {
    return "manage";
  }
  for (const section of sections) {
    if (section.items.some((item) => isActiveNavPath(pathname, item.href))) {
      return section.id;
    }
  }
  return null;
}

export type SearchPage = {
  label: string;
  href: string;
  description: string;
  icon: string;
  keywords: readonly string[];
};

export const BUSINESS_SEARCH_PAGES: readonly SearchPage[] = [
  {
    label: "Overview",
    href: "/dashboard",
    description: "Workspace home and account overview",
    icon: "LayoutGrid",
    keywords: ["overview", "home", "dashboard", "main", "start"],
  },
  {
    label: "Inbox",
    href: "/conversations",
    description: "Customer conversations, messages and replies",
    icon: "MessageSquare",
    keywords: [
      "inbox",
      "conversation",
      "conversations",
      "message",
      "messages",
      "chat",
      "chats",
      "reply",
      "replies",
      "messaging",
      "whatsapp",
      "whats",
      "whatapp",
      "wa",
      "telegram",
      "discord",
      "web chat",
    ],
  },
  {
    label: "Contacts",
    href: "/customers",
    description: "Customer directory and CRM pipeline",
    icon: "Users",
    keywords: ["contacts", "customers", "customer", "crm", "people", "leads"],
  },
  {
    label: "Channels",
    href: "/channels",
    description: "Connect WhatsApp, Telegram, Discord and Web Chat",
    icon: "Cable",
    keywords: [
      "channels",
      "channel",
      "connect",
      "whatsapp",
      "whats",
      "whatapp",
      "wa",
      "telegram",
      "discord",
      "web chat",
      "messaging",
    ],
  },
  {
    label: "Sales & invoices",
    href: "/sales",
    description: "Sales, invoices and payment approvals",
    icon: "ShoppingCart",
    keywords: ["sales", "invoice", "invoices", "payments", "receipts", "revenue"],
  },
  {
    label: "Products",
    href: "/products",
    description: "Product catalogue, prices and stock",
    icon: "Package",
    keywords: ["products", "product", "catalogue", "catalog", "inventory", "stock"],
  },
  {
    label: "Bookings",
    href: "/bookings",
    description: "Appointments, hotel stays and the team schedule",
    icon: "Calendar",
    keywords: ["bookings", "booking", "appointments", "schedule", "hotel", "reservations"],
  },
  {
    label: "Settings",
    href: "/settings",
    description: "Business profile, tone and industry",
    icon: "Settings",
    keywords: ["settings", "profile", "business", "preferences", "tone"],
  },
  {
    label: "Team members",
    href: "/settings/team",
    description: "Owners, staff invitations and access",
    icon: "Users",
    keywords: ["team", "members", "staff", "invite", "invitations", "access"],
  },
  {
    label: "Billing & credits",
    href: "/settings/billing",
    description: "Plans, credit balance and payment history",
    icon: "CreditCard",
    keywords: ["billing", "credits", "credit", "plans", "plan", "payments", "wallet"],
  },
  {
    label: "Find an agent",
    href: "/find-an-agent",
    description: "Browse certified Colly agents",
    icon: "Users",
    keywords: ["find", "agent", "agents", "partner", "partner directory", "help"],
  },
  {
    label: "QR code",
    href: "/settings/qr-code",
    description: "Print or download the business chat QR card",
    icon: "QrCode",
    keywords: ["qr", "code", "qr code", "print", "card", "scan"],
  },
  {
    label: "Web chat",
    href: "/settings/web-chat",
    description: "Website chat widget setup and embed code",
    icon: "MessageSquare",
    keywords: ["web chat", "website", "widget", "embed", "chat"],
  },
  {
    label: "AI agents",
    href: "/ai",
    description: "AI assistant settings and behaviour",
    icon: "Bot",
    keywords: ["ai", "assistant", "agents", "automation", "prompt"],
  },
  {
    label: "Academy",
    href: "/academy",
    description: "Free training lessons and certification",
    icon: "BookOpen",
    keywords: ["academy", "training", "lessons", "course", "certification"],
  },
  {
    label: "Notifications",
    href: "/notifications",
    description: "Escalations and owner alerts",
    icon: "Bell",
    keywords: ["notifications", "alerts", "escalations", "bell"],
  },
];

export const AGENT_SEARCH_PAGES: readonly SearchPage[] = [
  {
    label: "Dashboard",
    href: "/agents/dashboard",
    description: "Agent home and account overview",
    icon: "LayoutGrid",
    keywords: ["dashboard", "home", "overview", "start"],
  },
  {
    label: "Training",
    href: "/agents/training",
    description: "Course lessons and training progress",
    icon: "BookOpen",
    keywords: ["training", "lessons", "course", "courses", "academy", "learn"],
  },
  {
    label: "Certificate",
    href: "/agents/certificate",
    description: "Final exam and certificate",
    icon: "Award",
    keywords: ["certificate", "certification", "exam", "final exam", "qualification"],
  },
  {
    label: "Referrals",
    href: "/agents/referrals",
    description: "Referred businesses and commissions",
    icon: "Share2",
    keywords: ["referrals", "referral", "businesses", "commission", "invite"],
  },
  {
    label: "Wallet",
    href: "/agents/wallet",
    description: "Commission balance and payouts",
    icon: "Wallet",
    keywords: ["wallet", "payouts", "payout", "balance", "bank", "earnings"],
  },
  {
    label: "Training plan",
    href: "/agents/training",
    description: "Your required agent training plan",
    icon: "BookOpen",
    keywords: ["plan", "training", "courses", "roadmap"],
  },
  {
    label: "Certification",
    href: "/agents/certificate",
    description: "Certification status and badge",
    icon: "Award",
    keywords: ["certification", "certificate", "badge", "exam"],
  },
  {
    label: "Payouts",
    href: "/agents/wallet",
    description: "Withdraw commissions and manage bank details",
    icon: "Wallet",
    keywords: ["payouts", "payout", "withdraw", "bank", "wallet"],
  },
  {
    label: "Your account",
    href: "/agents/dashboard",
    description: "Agent profile and account details",
    icon: "User",
    keywords: ["account", "profile", "agent", "details"],
  },
];

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function searchTokens(page: SearchPage): string[] {
  return [page.label, page.description, page.href, ...page.keywords]
    .flatMap((part) => normalizeSearchText(part).split(" "))
    .filter(Boolean);
}

function isWithinOneEdit(query: string, token: string): boolean {
  if (query === token) return true;
  if (Math.abs(query.length - token.length) > 1) return false;

  let queryIndex = 0;
  let tokenIndex = 0;
  let edits = 0;

  while (queryIndex < query.length && tokenIndex < token.length) {
    if (query[queryIndex] === token[tokenIndex]) {
      queryIndex += 1;
      tokenIndex += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;

    if (query.length > token.length) {
      queryIndex += 1;
    } else if (query.length < token.length) {
      tokenIndex += 1;
    } else {
      queryIndex += 1;
      tokenIndex += 1;
    }
  }

  if (queryIndex < query.length || tokenIndex < token.length) edits += 1;
  return edits <= 1;
}

export function filterSearchPages(
  pages: readonly SearchPage[],
  query: string,
): SearchPage[] {
  const terms = normalizeSearchText(query).split(" ").filter(Boolean);
  if (terms.length === 0) return [...pages];

  return pages.filter((page) => {
    const tokens = searchTokens(page);
    return terms.every((term) =>
      tokens.some(
        (token) => token.includes(term) || (term.length > 2 && isWithinOneEdit(term, token)),
      ),
    );
  });
}

export type WorkspaceRole = "BUSINESS" | "AGENT";

export type WorkspaceAction = {
  label: "Switch" | "Enrol";
  href: string;
  enrol: boolean;
};

const WORKSPACE_SWITCH_HREFS: Record<WorkspaceRole, string> = {
  BUSINESS: "/dashboard",
  AGENT: "/agents/dashboard",
};

const WORKSPACE_ENROL_HREFS: Record<WorkspaceRole, string> = {
  BUSINESS: "/get-started/role?role=business",
  AGENT: "/get-started/role?role=agent",
};

/**
 * The action on an inactive workspace card. `role` names that card's workspace
 * (BUSINESS on /agents, AGENT on /dashboard), `hasProfile` says whether the
 * signed-in identity already owns it.
 *
 * An existing profile is a plain Switch straight to that workspace — no
 * signup, so no new row is created. Only a missing profile offers Enrol. The
 * same rule applies in both directions.
 */
export function workspaceAction(
  role: WorkspaceRole,
  hasProfile: boolean,
  switchHref: string = WORKSPACE_SWITCH_HREFS[role],
): WorkspaceAction {
  return hasProfile
    ? { label: "Switch", href: switchHref, enrol: false }
    : { label: "Enrol", href: WORKSPACE_ENROL_HREFS[role], enrol: true };
}
