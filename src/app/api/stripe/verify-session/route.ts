import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    return NextResponse.json(
      { active: false, error: "Stripe no está configurado en el servidor." },
      { status: 503 }
    );
  }

  const sessionId = (req.nextUrl.searchParams.get("session_id") || "").trim();
  if (!sessionId || !sessionId.startsWith("cs_")) {
    return NextResponse.json(
      { active: false, error: "Parámetro session_id inválido." },
      { status: 400 }
    );
  }

  try {
    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription", "customer"],
    });

    const sub =
      session.subscription && typeof session.subscription !== "string"
        ? session.subscription
        : null;
    const customer =
      session.customer && typeof session.customer !== "string" && !("deleted" in session.customer && session.customer.deleted)
        ? session.customer
        : null;

    const subStatus = sub?.status;
    const isPaidOrComplete =
      session.payment_status === "paid" ||
      session.status === "complete" ||
      subStatus === "active" ||
      subStatus === "trialing";

    const customerId =
      customer?.id ||
      (typeof session.customer === "string" ? session.customer : undefined);
    const subscriptionId =
      sub?.id ||
      (typeof session.subscription === "string"
        ? session.subscription
        : undefined);
    const email =
      session.customer_details?.email ||
      session.customer_email ||
      customer?.email ||
      session.metadata?.email ||
      undefined;
    const testMode = !session.livemode;

    if (!isPaidOrComplete) {
      return NextResponse.json({
        active: false,
        tier: "free",
        status: "inactive",
        customerId,
        subscriptionId,
        email,
        testMode,
      });
    }

    const mappedStatus: "active" | "trialing" =
      subStatus === "trialing" ? "trialing" : "active";

    // Sincronizar con Supabase si está configurado
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        let resolvedUserId =
          session.client_reference_id ||
          session.metadata?.user_id ||
          sub?.metadata?.user_id ||
          "";

        if (!resolvedUserId && email) {
          const { data: usersPage } = await admin.auth.admin.listUsers({
            page: 1,
            perPage: 200,
          });
          const match = usersPage?.users?.find(
            (u) => u.email?.toLowerCase() === email.toLowerCase()
          );
          if (match) resolvedUserId = match.id;
        }

        if (resolvedUserId) {
          await admin.from("subscriptions").upsert(
            {
              user_id: resolvedUserId,
              plan: "pro_monthly",
              status: mappedStatus,
              provider: "stripe",
              provider_customer_id: customerId ?? null,
              provider_subscription_id: subscriptionId ?? null,
              cancel_at_period_end: Boolean(sub?.cancel_at_period_end),
            },
            { onConflict: "user_id" }
          );
        }
      } catch {
        // No bloquear la activación si falla la sincronización opcional con Supabase
      }
    }

    return NextResponse.json({
      active: true,
      tier: "pro",
      status: mappedStatus,
      customerId,
      subscriptionId,
      email,
      testMode,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo verificar la sesión de pago en Stripe.";
    return NextResponse.json({ active: false, error: msg }, { status: 502 });
  }
}
