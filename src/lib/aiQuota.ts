import type { NextRequest } from "next/server";
import Stripe from "stripe";
import {
  getSupabaseAdminClient,
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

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
  email: string | null,
  accessToken: string
): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const dbReader = admin ?? getSupabaseServerAnonClient(accessToken);
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  // 1. Consultar primero public.subscriptions en Supabase
  let supabaseProRow: {
    plan?: string | null;
    status?: string | null;
    provider?: string | null;
    current_period_end?: string | null;
  } | null = null;

  if (dbReader) {
    try {
      const { data: sub } = await dbReader
        .from("subscriptions")
        .select("plan, status, provider, current_period_end")
        .eq("user_id", userId)
        .maybeSingle();
      if (sub) {
        supabaseProRow = sub;
        // Si es prueba gratuita manual y ya caducó, revertir a free en BD
        if (
          sub.provider === "manual" &&
          sub.status === "trialing" &&
          sub.current_period_end
        ) {
          const endMs = new Date(sub.current_period_end).getTime();
          if (Number.isFinite(endMs) && endMs <= Date.now()) {
            if (admin) {
              await admin
                .from("subscriptions")
                .update({
                  plan: "free",
                  status: "inactive",
                  cancel_at_period_end: false,
                })
                .eq("user_id", userId);
            }
            supabaseProRow = {
              ...sub,
              plan: "free",
              status: "inactive",
            };
          }
        }
      }
    } catch {
      // Silencioso
    }
  }

  const hasActiveSupabasePro = Boolean(
    supabaseProRow &&
      supabaseProRow.plan &&
      supabaseProRow.plan !== "free" &&
      (supabaseProRow.status === "active" ||
        supabaseProRow.status === "trialing")
  );

  // Respetar siempre suscripciones PRO concedidas manualmente o por Google Play
  if (
    hasActiveSupabasePro &&
    (supabaseProRow?.provider === "manual" ||
      supabaseProRow?.provider === "google_play")
  ) {
    return true;
  }

  // 2. Comprobar Stripe en el modo activo actual por email (case-insensitive)
  if (secretKey && email) {
    try {
      const stripe = new Stripe(secretKey);
      const normalizedEmail = email.trim().toLowerCase();
      const customers = await stripe.customers.list({
        email: normalizedEmail,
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
    } catch {
      // Si Stripe falla temporalmente, respetar el estado activo en Supabase
      if (hasActiveSupabasePro) return true;
    }
  }

  // 3. Si Stripe no encontró coincidencia pero el usuario tiene PRO activo en Supabase
  // (p. ej. activado por webhook, cuenta migrada o proveedor distinto), respetarlo.
  return hasActiveSupabasePro;
}

export async function checkServerAiQuota(
  req: NextRequest
): Promise<AiQuotaCheckResult> {
  const month = getCurrentUsageMonth();
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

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

  const { user } = await verifySupabaseAccessToken(token);
  if (!user) {
    return {
      allowed: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error:
        "Tu sesión ha caducado o no es válida. Inicia sesión de nuevo para usar los módulos de IA.",
      used: 0,
      limit: FREE_MONTHLY_AI_LIMIT,
      remaining: 0,
      isPro: false,
      month,
    };
  }

  const userId = user.id;
  const email = user.email ?? null;
  const isPro = await checkIsUserPro(userId, email, token);

  const dbReader =
    getSupabaseAdminClient() ?? getSupabaseServerAnonClient(token);
  let used = 0;

  if (dbReader) {
    try {
      const { count } = await dbReader
        .from("ai_usage")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("usage_month", month);
      used = count ?? 0;
    } catch {
      used = 0;
    }
  }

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
        "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis sin tarjeta; luego 2,99 €/mes) para análisis ilimitados.",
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
