import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";

const checkoutSchema = z.object({
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
  customerEmail: z.string().email().optional().or(z.literal("")),
  userId: z.string().max(128).optional(),
});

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

  let body: unknown;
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

  const { interval, customerEmail, userId } = parsed.data;
  const priceId =
    interval === "yearly"
      ? process.env.NEXT_PUBLIC_STRIPE_PRICE_YEARLY?.trim()
      : process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY?.trim();

  if (!priceId) {
    return NextResponse.json(
      {
        configured: false,
        error: `Falta configurar el ID de precio de Stripe para el plan ${
          interval === "yearly" ? "anual" : "mensual"
        } (${
          interval === "yearly"
            ? "NEXT_PUBLIC_STRIPE_PRICE_YEARLY"
            : "NEXT_PUBLIC_STRIPE_PRICE_MONTHLY"
        }).`,
      },
      { status: 503 }
    );
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.nextUrl.origin ||
    "https://nutrievolution-ten.vercel.app"
  ).replace(/\/$/, "");

  try {
    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      subscription_data: {
        trial_period_days: 7,
        metadata: {
          planInterval: interval,
          ...(userId ? { userId } : {}),
        },
      },
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      ...(userId ? { client_reference_id: userId } : {}),
      success_url: `${appUrl}/cuenta?checkout=success`,
      cancel_url: `${appUrl}/cuenta?checkout=canceled`,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo crear la sesión de pago en Stripe.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
