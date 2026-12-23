import type { NextRequest } from "next/server";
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

/**
 * Fuente única de verdad (0% Stripe): RPC `public.get_my_subscription_status()`.
 * Cubre tanto la prueba de 90 días como suscripciones activas de Google Play Billing.
 */
async function checkIsUserPro(
  userId: string,
  accessToken: string
): Promise<boolean> {
  const userClient = getSupabaseServerAnonClient(accessToken);

  if (userClient) {
    try {
      const { data, error } = await userClient.rpc("get_my_subscription_status");
      if (!error && data) {
        const row = (Array.isArray(data) ? data[0] : data) as {
          active?: boolean;
        };
        return Boolean(row?.active);
      }
    } catch {
      // Continuar con respaldo de tabla
    }
  }

  const dbReader = getSupabaseAdminClient() ?? userClient;
  if (dbReader) {
    try {
      const { data: sub } = await dbReader
        .from("subscriptions")
        .select("plan, status, current_period_end")
        .eq("user_id", userId)
        .maybeSingle();

      if (
        sub &&
        sub.plan &&
        sub.plan !== "free" &&
        (sub.status === "active" || sub.status === "trialing")
      ) {
        const endTs = sub.current_period_end
          ? new Date(sub.current_period_end).getTime()
          : null;
        if (!endTs || endTs >= Date.now()) {
          return true;
        }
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
  const isPro = await checkIsUserPro(userId, token);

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
        "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis y después 1,99 €/mes en Google Play) para análisis ilimitados.",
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
