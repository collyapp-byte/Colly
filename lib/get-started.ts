import { industryFromSlug, industrySlug } from "@/lib/business";
import { isPlanTierName, type PlanTier } from "@/lib/plans";

export const GET_STARTED_ROLES = ["business", "agent"] as const;

export type GetStartedRole = (typeof GET_STARTED_ROLES)[number];

export type GetStartedQuery = {
  role: GetStartedRole | null;
  industry: string | null;
  plan: PlanTier | null;
  ref: string | null;
};

type QuerySource = Record<string, string | string[] | undefined> | URLSearchParams;

function firstValue(
  source: QuerySource,
  key: string,
): string | string[] | undefined {
  if (source instanceof URLSearchParams) {
    const values = source.getAll(key);
    return values.length > 1 ? values : values[0];
  }
  return source[key];
}

function firstString(value: unknown): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

export function parseGetStartedRole(value: unknown): GetStartedRole | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "business" || raw === "agent" ? raw : null;
}

export function readGetStartedQuery(source: QuerySource): GetStartedQuery {
  const industry = industryFromSlug(firstString(firstValue(source, "industry")));
  const plan = firstString(firstValue(source, "plan"));
  const ref = firstString(firstValue(source, "ref"))?.slice(0, 64) ?? null;

  return {
    role: parseGetStartedRole(firstValue(source, "role")),
    industry: industry ? industrySlug(industry) : null,
    plan: isPlanTierName(plan) ? plan : null,
    ref,
  };
}

function appendQuery(
  path: string,
  query: Partial<GetStartedQuery>,
  email?: string,
): string {
  const params = new URLSearchParams();

  if (email) params.set("email", email);

  const role = parseGetStartedRole(query.role);
  if (role) params.set("role", role);

  const industry = industryFromSlug(query.industry);
  if (industry) params.set("industry", industrySlug(industry));

  const plan = firstString(query.plan ?? null);
  if (isPlanTierName(plan)) params.set("plan", plan);

  const ref = firstString(query.ref ?? null);
  if (ref) params.set("ref", ref.slice(0, 64));

  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

export function getStartedHref(query: Partial<GetStartedQuery> = {}): string {
  return appendQuery("/get-started", query);
}

export function getStartedVerifyHref(
  email: string,
  query: Partial<GetStartedQuery> = {},
): string {
  return appendQuery("/get-started/verify", query, email);
}

export function getStartedRoleHref(
  query: Partial<GetStartedQuery> = {},
): string {
  return appendQuery("/get-started/role", query);
}

export function getStartedFormHref(
  role: GetStartedRole,
  query: Partial<GetStartedQuery> = {},
): string {
  return appendQuery(`/get-started/${role}`, query);
}

export const AGENT_DASHBOARD_PATH = "/agents/dashboard";
export const BUSINESS_DASHBOARD_PATH = "/dashboard";

export type ProfileAvailability = {
  hasAgent: boolean;
  hasBusiness: boolean;
};

export function existingProfilePath(
  role: GetStartedRole | null,
  profiles: ProfileAvailability,
): string | null {
  if (role === "agent") {
    return profiles.hasAgent ? AGENT_DASHBOARD_PATH : null;
  }
  if (role === "business") {
    return profiles.hasBusiness ? BUSINESS_DASHBOARD_PATH : null;
  }
  if (profiles.hasBusiness) return BUSINESS_DASHBOARD_PATH;
  if (profiles.hasAgent) return AGENT_DASHBOARD_PATH;
  return null;
}

export function resolveGetStartedRedirect({
  role,
  profiles,
  onboardingPath,
}: {
  role: GetStartedRole | null;
  profiles: ProfileAvailability;
  onboardingPath: string;
}): string {
  return (
    existingProfilePath(role, profiles) ??
    safeAuthRedirectPath(onboardingPath, getStartedRoleHref())
  );
}

export const AUTH_CALLBACK_PATH = "/auth/callback";

export function safeAuthRedirectPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  if (/[\u0000-\u001F\u007F]/.test(value)) return fallback;

  try {
    const parsed = new URL(value, "https://auth.local");
    if (parsed.origin !== "https://auth.local") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function getStartedAuthCallbackUrl(
  origin: string,
  email: string,
  query: Partial<GetStartedQuery> = {},
): string {
  const url = new URL(AUTH_CALLBACK_PATH, origin);
  url.searchParams.set("next", getStartedRoleHref(query));

  const trimmedEmail = email.trim();
  if (trimmedEmail) url.searchParams.set("email", trimmedEmail);

  return url.toString();
}

export function getStartedVerifyErrorHref(
  email: string,
  query: Partial<GetStartedQuery> = {},
  reason = "link",
): string {
  const href = getStartedVerifyHref(email, query);
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}error=${encodeURIComponent(reason)}`;
}
