import type { NextRequest } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const FREE_MONTHLY_AI_LIMIT = 5;

export type AiQuotaActionType =
  | "analyze_dish"
  | "weekly_coach"
  | "label_scan"
  | "story_quote";

export interface AiQuotaSnapshot {
  used: number;
  limit: number | null;
  remaining: number | null;
  isPro: boolean;
  month: string;
}

export type AiQuotaCheckResult =
  | {
      allowed: true;
      userId: string;
      email: string | null;
      isPro: boolean;
      used: number;
      limit: number | null;
      remaining: number | null;
      month: string;
    }
  | {
      allowed: false;
      status: 401 | 403 | 503;
      code: "AUTH_REQUIRED" | "QUOTA_EXCEEDED" | "SERVICE_UNAVAILABLE";
      error: string;
      used: number;
      limit: number;
      remaining: number;
      isPro: false;
      month: string;
    };

export function getCurrentUsageMonth(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function checkIsUserPro(
  userId: string,
  email: string | null
): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  // 1. Si Stripe está configurado y tenemos email, comprobar en el modo activo actual
  if (secretKey && email) {
    try {
      const stripe = new Stripe(secretKey);
      const customers = await stripe.customers.list({
        email: email.toLowerCase(),
        limit: 5,
      });

      for (const customer of customers.data) {
        const activeSubs = await stripe.subscriptions.list({
          customer: customer.id,
          status: "active",
          limit: 1,
        });
        let matched = activeSubs.data[0];
        if (!matched) {
          const trialingSubs = await stripe.subscriptions.list({
            customer: customer.id,
            status: "trialing",
            limit: 1,
          });
          matched = trialingSubs.data[0];
        }
        if (matched) {
          if (admin) {
            try {
              await admin.from("subscriptions").upsert(
                {
                  user_id: userId,
                  plan: "pro_monthly",
                  status: matched.status === "trialing" ? "trialing" : "active",
                  provider: "stripe",
                  provider_customer_id: customer.id,
                  provider_subscription_id: matched.id,
                  cancel_at_period_end: Boolean(matched.cancel_at_period_end),
                },
                { onConflict: "user_id" }
              );
            } catch {
              // Silencioso
            }
          }
          return true;
        }
      }
      return false;
    } catch {
      // Caer a Supabase si Stripe falla temporalmente
    }
  }

  // 2. Respaldo: tabla public.subscriptions en Supabase
  if (admin) {
    try {
      const { data: sub } = await admin
        .from("subscriptions")
        .select("plan, status")
        .eq("user_id", userId)
        .maybeSingle();

      if (
        sub &&
        sub.plan !== "free" &&
        (sub.status === "active" || sub.status === "trialing")
      ) {
        return true;
      }
    } catch {
      // Silencioso
    }
  }

  return false;
}

export async function checkServerAiQuota(
  req: NextRequest
): Promise<AiQuotaCheckResult> {
  const month = getCurrentUsageMonth();
  const admin = getSupabaseAdminClient();
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!admin) {
    return {
      allowed: false,
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      error: "El servicio de cuentas aún no está configurado en el servidor.",
      used: 0,
      limit: FREE_MONTHLY_AI_LIMIT,
      remaining: 0,
      isPro: false,
      month,
    };
  }

  if (!token) {
    return {
      allowed: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error:
        "Inicia sesión (cuenta gratis en 10 segundos) para usar tus 5 análisis IA gratis al mes.",
      used: 0,
      limit: FREE_MONTHLY_AI_LIMIT,
      remaining: 0,
      isPro: false,
      month,
    };
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return {
      allowed: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error:
        "Inicia sesión (cuenta gratis en 10 segundos) para usar tus 5 análisis IA gratis al mes.",
      used: 0,
      limit: FREE_MONTHLY_AI_LIMIT,
      remaining: 0,
      isPro: false,
      month,
    };
  }

  const userId = userData.user.id;
  const email = userData.user.email ?? null;
  const isPro = await checkIsUserPro(userId, email);

  const { count } = await admin
    .from("ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("usage_month", month);

  const used = count ?? 0;

  if (isPro) {
    return {
      allowed: true,
      userId,
      email,
      isPro: true,
      used,
      limit: null,
      remaining: null,
      month,
    };
  }

  if (used >= FREE_MONTHLY_AI_LIMIT) {
    return {
      allowed: false,
      status: 403,
      code: "QUOTA_EXCEEDED",
      error:
        "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (0,99 €/mes los 3 primeros meses) para análisis ilimitados.",
      used,
      limit: FREE_MONTHLY_AI_LIMIT,
      remaining: 0,
      isPro: false,
      month,
    };
  }

  return {
    allowed: true,
    userId,
    email,
    isPro: false,
    used,
    limit: FREE_MONTHLY_AI_LIMIT,
    remaining: Math.max(0, FREE_MONTHLY_AI_LIMIT - used),
    month,
  };
}

export async function recordServerAiUsage(params: {
  userId: string;
  actionType: AiQuotaActionType;
  modelUsed: string;
  isPro: boolean;
  previousUsed: number;
  month: string;
}): Promise<AiQuotaSnapshot> {
  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      await admin.from("ai_usage").insert({
        user_id: params.userId,
        usage_month: params.month,
        action_type: params.actionType,
        model_used: params.modelUsed,
      });
    } catch {
      // No bloquear la respuesta si falla el registro de telemetría
    }
  }

  const nextUsed = params.previousUsed + 1;
  return {
    used: nextUsed,
    limit: params.isPro ? null : FREE_MONTHLY_AI_LIMIT,
    remaining: params.isPro
      ? null
      : Math.max(0, FREE_MONTHLY_AI_LIMIT - nextUsed),
    isPro: params.isPro,
    month: params.month,
  };
}
