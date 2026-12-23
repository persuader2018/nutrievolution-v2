import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

interface SubscriptionStatusRpcRow {
  active?: boolean;
  tier?: "pro" | "free";
  status?: "active" | "trialing" | "past_due" | "canceled" | "inactive";
  provider?: string | null;
  trial_used?: boolean;
  trial_expired?: boolean;
  trial_ends_at?: string | null;
  days_left?: number | null;
  cancel_at_period_end?: boolean;
  customer_id?: string | null;
}

/**
 * Fuente única de verdad de suscripción (0% Stripe):
 * Usa `public.get_my_subscription_status()` en Supabase (soporta prueba de 90 días y Google Play Billing).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const userIdParam = (req.nextUrl.searchParams.get("userId") || "").trim();

  let resolvedUserId = userIdParam;

  if (token) {
    const { user } = await verifySupabaseAccessToken(token);
    if (user) {
      resolvedUserId = user.id;
      const userClient = getSupabaseServerAnonClient(token);
      if (userClient) {
        try {
          const { data, error } = await userClient.rpc(
            "get_my_subscription_status"
          );
          if (!error && data) {
            const row = (
              Array.isArray(data) ? data[0] : data
            ) as SubscriptionStatusRpcRow;

            const isActive = Boolean(row.active);
            const daysLeft =
              typeof row.days_left === "number" ? row.days_left : undefined;

            return NextResponse.json({
              active: isActive,
              tier: (isActive ? "pro" : "free") as "pro" | "free",
              status:
                row.status ||
                (isActive
                  ? "trialing"
                  : row.trial_expired
                    ? "canceled"
                    : "inactive"),
              provider: row.provider || (isActive ? "google_play" : "none"),
              trialUsed: Boolean(row.trial_used),
              trialExpired: Boolean(row.trial_expired),
              trialEndsAt: row.trial_ends_at ?? undefined,
              daysLeft,
              trialDaysLeft: daysLeft,
              cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
              testMode: false,
            });
          }
        } catch {
          // Continuar con respaldo admin si el RPC fallara
        }
      }
    }
  }

  const admin = getSupabaseAdminClient();
  if (admin && resolvedUserId) {
    try {
      const { data: subRow } = await admin
        .from("subscriptions")
        .select(
          "plan, status, provider, current_period_end, cancel_at_period_end"
        )
        .eq("user_id", resolvedUserId)
        .maybeSingle();

      if (subRow) {
        const periodEnd = subRow.current_period_end
          ? new Date(subRow.current_period_end).getTime()
          : null;
        const expired = Boolean(periodEnd && periodEnd < Date.now());
        const isActive =
          !expired &&
          subRow.plan !== "free" &&
          (subRow.status === "active" || subRow.status === "trialing");

        return NextResponse.json({
          active: isActive,
          tier: isActive ? "pro" : "free",
          status: isActive ? subRow.status : expired ? "canceled" : "inactive",
          provider: subRow.provider || "none",
          trialUsed: Boolean(subRow.current_period_end),
          trialExpired: expired,
          trialEndsAt: subRow.current_period_end ?? undefined,
          cancelAtPeriodEnd: Boolean(subRow.cancel_at_period_end),
          testMode: false,
        });
      }
    } catch {
      // Silencioso
    }
  }

  return NextResponse.json({
    active: false,
    tier: "free",
    status: "inactive",
    provider: "none",
    trialUsed: false,
    trialExpired: false,
    testMode: false,
  });
}
