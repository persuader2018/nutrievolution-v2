import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  const email = (req.nextUrl.searchParams.get("email") || "").trim().toLowerCase();
  const userId = (req.nextUrl.searchParams.get("userId") || "").trim();
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const isTestKey = Boolean(secretKey?.startsWith("sk_test_"));

  if (!email && !userId) {
    return NextResponse.json({
      active: false,
      tier: "free",
      status: "inactive",
      testMode: isTestKey,
    });
  }

  const admin = getSupabaseAdminClient();

  let trialUsed = false;
  let trialEndsAt: string | undefined;

  // 0. Comprobar si en Supabase tiene PRO concedido manualmente (incl. prueba 90 días) o por Google Play
  let supabaseSubRow: {
    plan?: string | null;
    status?: string | null;
    provider?: string | null;
    provider_customer_id?: string | null;
    provider_subscription_id?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
    cancel_at_period_end?: boolean | null;
  } | null = null;

  if (admin && userId) {
    try {
      const [{ data: subRow }, { data: adminUserData }] = await Promise.all([
        admin
          .from("subscriptions")
          .select(
            "plan, status, provider, provider_customer_id, provider_subscription_id, current_period_start, current_period_end, cancel_at_period_end"
          )
          .eq("user_id", userId)
          .maybeSingle(),
        admin.auth.admin.getUserById(userId),
      ]);

      const appMeta = (adminUserData?.user?.app_metadata ?? {}) as Record<
        string,
        unknown
      >;
      if (appMeta.pro_trial_used === true) {
        trialUsed = true;
      }
      if (typeof appMeta.pro_trial_ends_at === "string") {
        trialEndsAt = appMeta.pro_trial_ends_at;
      }

      if (subRow) {
        supabaseSubRow = subRow;
        if (
          subRow.provider_subscription_id === "free_trial_90d" ||
          subRow.current_period_start !== null
        ) {
          trialUsed = true;
        }
        if (subRow.current_period_end) {
          trialEndsAt = subRow.current_period_end;
        }

        // Comprobar si la prueba gratuita manual de 90 días ha caducado
        if (
          subRow.provider === "manual" &&
          subRow.status === "trialing" &&
          subRow.current_period_end
        ) {
          const endMs = new Date(subRow.current_period_end).getTime();
          if (Number.isFinite(endMs) && endMs <= Date.now()) {
            await admin
              .from("subscriptions")
              .update({
                plan: "free",
                status: "inactive",
                cancel_at_period_end: false,
              })
              .eq("user_id", userId);
            supabaseSubRow = {
              ...subRow,
              plan: "free",
              status: "inactive",
              cancel_at_period_end: false,
            };
          }
        }

        const isActiveInDb =
          supabaseSubRow.plan !== "free" &&
          (supabaseSubRow.status === "active" ||
            supabaseSubRow.status === "trialing");

        if (
          isActiveInDb &&
          (supabaseSubRow.provider === "manual" ||
            supabaseSubRow.provider === "google_play")
        ) {
          return NextResponse.json({
            active: true,
            tier: "pro",
            status: supabaseSubRow.status,
            provider: supabaseSubRow.provider,
            trialUsed,
            trialEndsAt,
            cancelAtPeriodEnd: Boolean(supabaseSubRow.cancel_at_period_end),
            customerId: supabaseSubRow.provider_customer_id || undefined,
            testMode: false,
          });
        }
      }
    } catch {
      // Continuar con comprobación Stripe
    }
  }

  // 1. Cuando Stripe está configurado y tenemos email, el estado real en Stripe (en el modo activo: Test o Live) manda para suscripciones Stripe.
  if (secretKey && email) {
    try {
      const stripe = new Stripe(secretKey);
      const customers = await stripe.customers.list({ email, limit: 5 });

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

          if (admin && userId) {
            try {
              await admin.from("subscriptions").upsert(
                {
                  user_id: userId,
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
            trialUsed: true,
            cancelAtPeriodEnd: Boolean(matchedSub.cancel_at_period_end),
            customerId: customer.id,
            testMode: !matchedSub.livemode,
          });
        }
      }

      // Solo revertir a free en Supabase si la fila existente era de provider "stripe"
      if (admin && userId && supabaseSubRow?.provider === "stripe") {
        try {
          await admin
            .from("subscriptions")
            .update({
              plan: "free",
              status: "inactive",
              cancel_at_period_end: false,
            })
            .eq("user_id", userId);
        } catch {
          // Silencioso
        }
      }

      return NextResponse.json({
        active: false,
        tier: "free",
        status: "inactive",
        trialUsed,
        trialEndsAt,
        testMode: isTestKey,
      });
    } catch {
      // Si Stripe falla temporalmente, caer a Supabase como respaldo
    }
  }

  // 2. Respaldo en Supabase si Stripe no está configurado, falló o no llegó email
  if (
    supabaseSubRow &&
    (supabaseSubRow.status === "active" || supabaseSubRow.status === "trialing") &&
    supabaseSubRow.plan !== "free"
  ) {
    return NextResponse.json({
      active: true,
      tier: "pro",
      status: supabaseSubRow.status,
      provider: supabaseSubRow.provider || "manual",
      trialUsed,
      trialEndsAt,
      cancelAtPeriodEnd: Boolean(supabaseSubRow.cancel_at_period_end),
      customerId: supabaseSubRow.provider_customer_id || undefined,
      testMode: isTestKey,
    });
  }

  return NextResponse.json({
    active: false,
    tier: "free",
    status: "inactive",
    trialUsed,
    trialEndsAt,
    testMode: isTestKey,
  });
}
