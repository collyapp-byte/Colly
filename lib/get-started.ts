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
