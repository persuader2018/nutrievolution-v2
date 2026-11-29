import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase";

function mapStripeStatus(
  status: Stripe.Subscription.Status
): "active" | "trialing" | "past_due" | "canceled" | "inactive" {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return "inactive";
  }
}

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
              cancel_at_period_end: false,
            },
            { onConflict: "user_id" }
          );
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const mappedStatus =
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : mapStripeStatus(sub.status);

        const isYearly = sub.items.data.some(
          (item) => item.price?.recurring?.interval === "year"
        );
        const isPro = mappedStatus === "active" || mappedStatus === "trialing";
        const plan = !isPro
          ? "free"
          : isYearly
            ? "pro_yearly"
            : "pro_monthly";

        const userId = sub.metadata?.userId;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;

        if (userId) {
          await admin.from("subscriptions").upsert(
            {
              user_id: userId,
              plan,
              status: mappedStatus,
              provider: "stripe",
              provider_customer_id: customerId,
              provider_subscription_id: sub.id,
              cancel_at_period_end: Boolean(sub.cancel_at_period_end),
            },
            { onConflict: "user_id" }
          );
        } else {
          await admin
            .from("subscriptions")
            .update({
              plan,
              status: mappedStatus,
              cancel_at_period_end: Boolean(sub.cancel_at_period_end),
            })
            .eq("provider_subscription_id", sub.id);
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subRef = invoice.parent?.subscription_details?.subscription;
        const subscriptionId =
          typeof subRef === "string" ? subRef : subRef?.id;
        if (subscriptionId) {
          await admin
            .from("subscriptions")
            .update({ status: "past_due" })
            .eq("provider_subscription_id", subscriptionId);
        }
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
