import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";

const AUTO_PRICE_LOOKUP_KEY = "nutrievolution_pro_monthly_auto";

const checkoutSchema = z.object({
  interval: z.enum(["monthly", "yearly"]).optional(),
  plan: z.enum(["monthly", "yearly"]).optional(),
  customerEmail: z.string().email().optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
  userId: z.string().max(128).optional(),
});

async function resolveStripePrice(
  stripe: Stripe,
  interval: "monthly" | "yearly"
): Promise<{ priceId: string }> {
  const envPriceId =
    interval === "yearly" && process.env.NEXT_PUBLIC_STRIPE_PRICE_YEARLY?.trim()
      ? process.env.NEXT_PUBLIC_STRIPE_PRICE_YEARLY.trim()
      : process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY?.trim() || "";

  let resolvedPriceId = "";

  // 1. Intentar reutilizar el precio de entorno en el modo actual (Live o Test)
  if (envPriceId) {
    try {
      const existing = await stripe.prices.retrieve(envPriceId);
      if (existing && existing.active) {
        resolvedPriceId = existing.id;
      }
    } catch {
      // ID de otro modo (p. ej. Live ID mientras usamos sk_test_...) -> crear/reutilizar en este modo
    }
  }

  // 2. Si no existe en este modo, buscar o crear producto + precio 2,99 EUR/mes (IVA incluido)
  if (!resolvedPriceId) {
    const byLookup = await stripe.prices.list({
      lookup_keys: [AUTO_PRICE_LOOKUP_KEY],
      active: true,
      limit: 1,
    });

    if (byLookup.data.length > 0) {
      resolvedPriceId = byLookup.data[0].id;
    } else {
      const products = await stripe.products.list({ active: true, limit: 25 });
      let product = products.data.find(
        (p) => p.metadata?.app === "nutrievolution"
      );

      if (!product) {
        product = await stripe.products.create({
          name: "Nutrievolution PRO",
          description:
            "Análisis de platos con IA ilimitado, Coach Nutricional Semanal y Stories 9:16.",
          metadata: { app: "nutrievolution" },
        });
      }

      const createdPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: 299,
        currency: "eur",
        recurring: { interval: "month" },
        tax_behavior: "inclusive",
        lookup_key: AUTO_PRICE_LOOKUP_KEY,
        transfer_lookup_key: true,
        metadata: { app: "nutrievolution" },
      });
      resolvedPriceId = createdPrice.id;
    }
  }

  return { priceId: resolvedPriceId };
}

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "La pasarela Stripe aún no está configurada en las variables de entorno (STRIPE_SECRET_KEY). Añádela en Vercel o .env.local para activar los pagos web.",
      },
      { status: 503 }
    );
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parámetros de suscripción inválidos." },
      { status: 400 }
    );
  }

  const interval = parsed.data.interval ?? parsed.data.plan ?? "monthly";
  const customerEmail = (
    parsed.data.customerEmail ||
    parsed.data.email ||
    ""
  )
    .trim()
    .toLowerCase();
  const userId = (parsed.data.userId || "").trim();

  if (!customerEmail) {
    return NextResponse.json(
      {
        error:
          "Inicia sesión con tu cuenta antes de suscribirte para vincular tu plan PRO.",
      },
      { status: 400 }
    );
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.nextUrl.origin ||
    "https://nutrievolution-ten.vercel.app"
  ).replace(/\/$/, "");

  try {
    const stripe = new Stripe(secretKey);
    const { priceId } = await resolveStripePrice(stripe, interval);

    // Reutilizar cliente existente en Stripe para ese email (evita duplicados)
    const existingCustomers = await stripe.customers.list({
      email: customerEmail,
      limit: 1,
    });
    const existingCustomerId = existingCustomers.data[0]?.id;

    const sharedMetadata: Record<string, string> = {
      app: "nutrievolution",
      email: customerEmail,
      user_id: userId,
    };

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      metadata: sharedMetadata,
      subscription_data: {
        metadata: {
          ...sharedMetadata,
          planInterval: interval,
          planPrice: "2.99_monthly",
        },
      },
      ...(existingCustomerId
        ? { customer: existingCustomerId }
        : { customer_email: customerEmail }),
      ...(userId ? { client_reference_id: userId } : {}),
      success_url: `${appUrl}/cuenta?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/cuenta?checkout=cancelled`,
    };

    const session = await stripe.checkout.sessions.create(sessionParams);

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      testMode: secretKey.startsWith("sk_test_"),
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo crear la sesión de pago en Stripe.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
