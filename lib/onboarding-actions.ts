"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { isMissingConfigError } from "@/lib/supabase/env";
import { DEFAULT_INDUSTRY, industryFromSlug } from "@/lib/business";
import { FREE_PLAN_LIMITS, isPlanTierName } from "@/lib/plans";
import {
  getStartedRoleHref,
  safeAuthRedirectPath,
} from "@/lib/get-started";
import { postAuthPathForIdentity } from "@/lib/post-auth";
import type { AuthFormState } from "@/lib/auth-form";
import { isValidEmail } from "@/lib/validators";

const UNUSED_PASSWORD = "";

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

async function sessionEmail(): Promise<
  { ok: true; email: string; userId: string } | { ok: false; error: string }
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return { ok: false, error: "Your session expired. Start again." };
    }
    return { ok: true, email: user.email.toLowerCase(), userId: user.id };
  } catch (error) {
    if (isMissingConfigError(error)) {
      return { ok: false, error: error.message };
    }
    console.error("[onboarding] session:", error);
    return { ok: false, error: "Could not verify your session. Try again." };
  }
}

export async function resolvePostOtpPath(
  role: unknown,
  onboardingPath: string,
): Promise<string> {
  const fallback = safeAuthRedirectPath(onboardingPath, getStartedRoleHref());

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    return await postAuthPathForIdentity(
      user ? { id: user.id, email: user.email ?? null } : null,
      role,
      fallback,
    );
  } catch (error) {
    console.error("[onboarding] post-OTP redirect:", error);
    return fallback;
  }
}

/**
 * Completes the Business half of the funnel after the email code has been
 * verified. Creates (or adopts) the owner User + Business rows and enters the
 * dashboard. The agent ID is optional and only records a referral.
 */
export async function completeBusinessOnboarding(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const businessName = readField(formData, "businessName");
  const ownerName = readField(formData, "ownerName");
  const phone = readField(formData, "phone");
  const agentId = readField(formData, "agentId") || readField(formData, "ref");
  const industry = industryFromSlug(readField(formData, "industry"));
  const plan = readField(formData, "plan");
  const selectedPlan = isPlanTierName(plan) ? plan : null;

  if (!businessName || !ownerName || !phone) {
    return { error: "Please fill in every field.", notice: null };
  }

  const session = await sessionEmail();
  if (!session.ok) return { error: session.error, notice: null };
  if (!isValidEmail(session.email)) {
    return { error: "Enter a valid email address.", notice: null };
  }

  const existing = await prisma.user.findUnique({
    where: { email: session.email },
  });

  if (existing?.supabaseUserId && existing.supabaseUserId !== session.userId) {
    return { error: "That email is already registered. Sign in instead.", notice: null };
  }

  const referringAgent = agentId
    ? await prisma.agent.findUnique({ where: { agentNumber: agentId } })
    : null;

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { supabaseUserId: session.userId, name: ownerName },
    });
    if (referringAgent) {
      await prisma.business.updateMany({
        where: { id: existing.businessId, referredByAgentId: null },
        data: {
          referredByAgentId: referringAgent.id,
          commissionEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });
    }
    if (industry || selectedPlan) {
      await prisma.business.update({
        where: { id: existing.businessId },
        data: {
          ...(industry ? { industry } : {}),
          ...(selectedPlan ? { selectedPlan } : {}),
        },
      });
    }
  } else {
    const business = await prisma.business.create({
      data: {
        name: businessName,
        phone,
        whatsappNumber: phone,
        industry: industry ?? DEFAULT_INDUSTRY,
        selectedPlan,
        plan: "free",
        planStatus: "inactive",
        planCredits: FREE_PLAN_LIMITS.credits,
        topUpCredits: 0,
        lastFreeGrantAt: new Date(),
        referredByAgentId: referringAgent?.id ?? null,
        commissionEndsAt: referringAgent
          ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          : null,
      },
    });

    await prisma.user.create({
      data: {
        businessId: business.id,
        email: session.email,
        name: ownerName,
        password: UNUSED_PASSWORD,
        role: "OWNER",
        supabaseUserId: session.userId,
      },
    });
  }

  redirect("/dashboard");
}

/**
 * Completes the Agent half of the funnel after verification. Creates (or
 * adopts) the Agent row and enters the training dashboard.
 */
export async function completeAgentOnboarding(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const fullName = readField(formData, "fullName");
  const phone = readField(formData, "phone");
  const state = readField(formData, "state");

  if (!fullName || !phone || !state) {
    return { error: "Please fill in every field.", notice: null };
  }

  const session = await sessionEmail();
  if (!session.ok) return { error: session.error, notice: null };

  const existing = await prisma.agent.findUnique({
    where: { email: session.email },
  });

  if (existing?.supabaseUserId && existing.supabaseUserId !== session.userId) {
    return { error: "That email is already registered as an agent.", notice: null };
  }

  if (existing) {
    await prisma.agent.update({
      where: { id: existing.id },
      data: {
        supabaseUserId: session.userId,
        fullName,
        phone,
        state,
      },
    });
  } else {
    let agentNumber = `AG-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const clash = await prisma.agent.findUnique({ where: { agentNumber } });
      if (!clash) break;
      agentNumber = `AG-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    }

    await prisma.agent.create({
      data: {
        agentNumber,
        email: session.email,
        fullName,
        phone,
        state,
        supabaseUserId: session.userId,
      },
    });
  }

  redirect("/agents/dashboard");
}
