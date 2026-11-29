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
  const monthlyPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY?.trim();
  const yearlyPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_YEARLY?.trim();
  const priceId =
    interval === "yearly" && yearlyPriceId ? yearlyPriceId : monthlyPriceId;

  if (!priceId) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Falta configurar el ID de precio de Stripe (NEXT_PUBLIC_STRIPE_PRICE_MONTHLY) en las variables de entorno.",
      },
      { status: 503 }
    );
  }

  const launchCouponId = process.env.STRIPE_LAUNCH_COUPON_ID?.trim() || "";
  const applyLaunchCoupon = Boolean(launchCouponId) && interval === "monthly";

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.nextUrl.origin ||
    "https://nutrievolution-ten.vercel.app"
  ).replace(/\/$/, "");

  try {
    const stripe = new Stripe(secretKey);

    // Regla Stripe API: nunca combinar `discounts` con `allow_promotion_codes`
    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      ...(applyLaunchCoupon
        ? { discounts: [{ coupon: launchCouponId }] }
        : { allow_promotion_codes: true }),
      subscription_data: {
        metadata: {
          planInterval: interval,
          launchOffer: applyLaunchCoupon ? "0.99_3m_then_2.99" : "standard",
          ...(userId ? { userId } : {}),
        },
      },
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      ...(userId ? { client_reference_id: userId } : {}),
      success_url: `${appUrl}/cuenta?checkout=success`,
      cancel_url: `${appUrl}/cuenta?checkout=canceled`,
    };

    const session = await stripe.checkout.sessions.create(sessionParams);

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      launchOfferApplied: applyLaunchCoupon,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo crear la sesión de pago en Stripe.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
