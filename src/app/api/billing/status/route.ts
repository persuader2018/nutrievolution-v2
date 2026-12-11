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

  // 0. Comprobar si en Supabase tiene PRO concedido manualmente o por Google Play (no sobrescribir con Stripe)
  let supabaseSubRow: {
    plan?: string | null;
    status?: string | null;
    provider?: string | null;
    provider_customer_id?: string | null;
  } | null = null;

  if (admin && userId) {
    try {
      const { data: subRow } = await admin
        .from("subscriptions")
        .select("plan, status, provider, provider_customer_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (subRow) {
        supabaseSubRow = subRow;
        const isActiveInDb =
          subRow.plan !== "free" &&
          (subRow.status === "active" || subRow.status === "trialing");

        if (
          isActiveInDb &&
          (subRow.provider === "manual" || subRow.provider === "google_play")
        ) {
          return NextResponse.json({
            active: true,
            tier: "pro",
            status: subRow.status,
            customerId: subRow.provider_customer_id || undefined,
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
      customerId: supabaseSubRow.provider_customer_id || undefined,
      testMode: isTestKey,
    });
  }

  return NextResponse.json({
    active: false,
    tier: "free",
    status: "inactive",
    testMode: isTestKey,
  });
}
