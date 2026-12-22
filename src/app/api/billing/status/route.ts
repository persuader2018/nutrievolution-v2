import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
  getSupabaseAdminClient,
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

const ENABLE_REAL_PAYMENTS =
  process.env.NEXT_PUBLIC_ENABLE_REAL_PAYMENTS === "true";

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

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const emailParam = (req.nextUrl.searchParams.get("email") || "")
    .trim()
    .toLowerCase();
  const userIdParam = (req.nextUrl.searchParams.get("userId") || "").trim();
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const isTestKey = Boolean(secretKey?.startsWith("sk_test_"));

  let resolvedEmail = emailParam;
  let resolvedUserId = userIdParam;

  // 1. Fuente de verdad principal con JWT: RPC SECURITY DEFINER `get_my_subscription_status()`
  // (Caduca automáticamente a `free` si pasaron los 90 días y devuelve `trialExpired`, `trialEndsAt`, `daysLeft`)
  if (token) {
    const { user } = await verifySupabaseAccessToken(token);
    if (user) {
      resolvedUserId = user.id;
      resolvedEmail = (user.email || resolvedEmail).toLowerCase();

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
            const rpcResponse = {
              active: isActive,
              tier: (isActive ? "pro" : "free") as "pro" | "free",
              status:
                row.status ||
                (isActive ? "trialing" : row.trial_expired ? "canceled" : "inactive"),
              provider: row.provider || (isActive ? "manual" : "none"),
              trialUsed: Boolean(row.trial_used),
              trialExpired: Boolean(row.trial_expired),
              trialEndsAt: row.trial_ends_at ?? undefined,
              daysLeft:
                typeof row.days_left === "number" ? row.days_left : undefined,
              trialDaysLeft:
                typeof row.days_left === "number" ? row.days_left : undefined,
              cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
              customerId: row.customer_id ?? undefined,
              testMode: false,
            };

            // Mientras ENABLE_REAL_PAYMENTS sea false, o si ya está activo, manda el RPC
            if (!ENABLE_REAL_PAYMENTS || isActive) {
              return NextResponse.json(rpcResponse);
            }
          }
        } catch {
          // Continuar con respaldo si el RPC fallara
        }
      }
    }
  }

  if (!resolvedEmail && !resolvedUserId) {
    return NextResponse.json({
      active: false,
      tier: "free",
      status: "inactive",
      trialUsed: false,
      trialExpired: false,
      testMode: isTestKey,
    });
  }

  const admin = getSupabaseAdminClient();

  // 2. Solo consultar Stripe si ENABLE_REAL_PAYMENTS === true
  if (ENABLE_REAL_PAYMENTS && secretKey && resolvedEmail) {
    try {
      const stripe = new Stripe(secretKey);
      const customers = await stripe.customers.list({
        email: resolvedEmail,
        limit: 5,
      });

      for (const customer of customers.data) {
        const activeSubs = await stripe.subscriptions.list({
          customer: customer.id,
          status: "active",
          limit: 1,
        });

        let matchedSub = activeSubs.data[0];
        if (!matchedSub) {
          const trialingSubs = await stripe.subscriptions.list({
            customer: customer.id,
            status: "trialing",
            limit: 1,
          });
          matchedSub = trialingSubs.data[0];
        }

        if (matchedSub) {
          const mappedStatus: "active" | "trialing" =
            matchedSub.status === "trialing" ? "trialing" : "active";

          if (admin && resolvedUserId) {
            try {
              await admin.from("subscriptions").upsert(
                {
                  user_id: resolvedUserId,
                  plan: "pro_monthly",
                  status: mappedStatus,
                  provider: "stripe",
                  provider_customer_id: customer.id,
                  provider_subscription_id: matchedSub.id,
                  cancel_at_period_end: Boolean(matchedSub.cancel_at_period_end),
                },
                { onConflict: "user_id" }
              );
            } catch {
              // Silencioso
            }
          }

          return NextResponse.json({
            active: true,
            tier: "pro",
            status: mappedStatus,
            provider: "stripe",
            customerId: customer.id,
            testMode: !matchedSub.livemode,
          });
        }
      }
    } catch {
      // Caer a Supabase
    }
  }

  // 3. Respaldo directo en tabla public.subscriptions si admin está disponible
  if (admin && resolvedUserId) {
    try {
      const { data: subRow } = await admin
        .from("subscriptions")
        .select(
          "plan, status, provider, provider_customer_id, current_period_end, cancel_at_period_end"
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
          customerId: subRow.provider_customer_id || undefined,
          testMode: isTestKey,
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
    trialUsed: false,
    trialExpired: false,
    testMode: false,
  });
}
