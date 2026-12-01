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

  // 1. Consultar primero Supabase `subscriptions` si hay userId
  if (admin && userId) {
    try {
      const { data: subRow } = await admin
        .from("subscriptions")
        .select("plan, status, provider_customer_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (
        subRow &&
        (subRow.status === "active" || subRow.status === "trialing") &&
        subRow.plan !== "free"
      ) {
        return NextResponse.json({
          active: true,
          tier: "pro",
          status: subRow.status,
          customerId: subRow.provider_customer_id || undefined,
          testMode: isTestKey,
        });
      }
    } catch {
      // Continuar con respaldo directo de Stripe
    }
  }

  // 2. Respaldo directo contra Stripe por email (funciona tanto en Test como en Live Mode)
  if (secretKey && email) {
    try {
      const stripe = new Stripe(secretKey);
      const customers = await stripe.customers.list({ email, limit: 3 });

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

          // Sincronizar también en Supabase si tenemos userId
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
    } catch {
      // Degradación limpia
    }
  }

  return NextResponse.json({
    active: false,
    tier: "free",
    status: "inactive",
    testMode: isTestKey,
  });
}
