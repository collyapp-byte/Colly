import { hasAgentProfile } from "@/lib/agent-auth";
import { hasBusinessProfile } from "@/lib/auth";
import {
  getStartedRoleHref,
  parseGetStartedRole,
  resolveGetStartedRedirect,
  safeAuthRedirectPath,
} from "@/lib/get-started";

export type PostAuthIdentity = {
  id: string;
  email: string | null;
};

export async function postAuthPathForIdentity(
  identity: PostAuthIdentity | null,
  role: unknown,
  onboardingPath: string,
): Promise<string> {
  const fallback = safeAuthRedirectPath(onboardingPath, getStartedRoleHref());
  if (!identity) return fallback;

  try {
    const [hasAgent, hasBusiness] = await Promise.all([
      hasAgentProfile(identity.id, identity.email),
      hasBusinessProfile(identity.id, identity.email),
    ]);

    return resolveGetStartedRedirect({
      role: parseGetStartedRole(role),
      profiles: { hasAgent, hasBusiness },
      onboardingPath: fallback,
    });
  } catch (error) {
    console.error("[post-auth] profile lookup:", error);
    return fallback;
  }
}
