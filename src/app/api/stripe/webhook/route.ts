import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secretKey || !webhookSecret) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Webhook de Stripe no configurado (faltan STRIPE_SECRET_KEY o STRIPE_WEBHOOK_SECRET).",
      },
      { status: 503 }
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Falta la cabecera stripe-signature." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  const stripe = new Stripe(secretKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Firma del webhook no válida.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    // Stripe recibe 200 OK si la firma era válida aunque Supabase no esté conectado aún
    return NextResponse.json({
      received: true,
      synced: false,
      note: "Supabase service role no configurado; evento verificado sin persistencia en nube.",
    });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.client_reference_id;
        if (userId && session.subscription) {
          const subscriptionId =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription.id;
          const customerId =
            typeof session.customer === "string"
              ? session.customer
              : session.customer?.id ?? null;

          await admin.from("subscriptions").upsert(
            {
              user_id: userId,
              plan: "pro_monthly",
              status: "active",
              provider: "stripe",
              provider_customer_id: customerId,
              provider_subscription_id: subscriptionId,
            },
            { onConflict: "user_id" }
          );
        }
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const mappedStatus =
          sub.status === "active"
            ? "active"
            : sub.status === "trialing"
            ? "trialing"
            : sub.status === "past_due"
            ? "past_due"
            : "canceled";

        const isYearly = sub.items.data.some(
          (item) => item.price?.recurring?.interval === "year"
        );
        const plan =
          mappedStatus === "canceled"
            ? "free"
            : isYearly
            ? "pro_yearly"
            : "pro_monthly";

        await admin
          .from("subscriptions")
          .update({
            plan,
            status: mappedStatus,
            cancel_at_period_end: Boolean(sub.cancel_at_period_end),
          })
          .eq("provider_subscription_id", sub.id);
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true, synced: true });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Error sincronizando evento de Stripe con Supabase.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
