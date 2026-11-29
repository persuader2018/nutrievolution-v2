import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";

const portalSchema = z.object({
  customerId: z.string().min(3).max(128).optional(),
});

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "El portal de facturación Stripe aún no está configurado en las variables de entorno (STRIPE_SECRET_KEY).",
      },
      { status: 503 }
    );
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // permitir cuerpo vacío
  }

  const parsed = portalSchema.safeParse(body);
  if (!parsed.success || !parsed.data.customerId) {
    return NextResponse.json(
      {
        error:
          "No se encontró un identificador de cliente de Stripe asociado a tu cuenta. Si te suscribiste desde Google Play, gestiona tu suscripción desde Google Play Store.",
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
    const session = await stripe.billingPortal.sessions.create({
      customer: parsed.data.customerId,
      return_url: `${appUrl}/cuenta`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo abrir el portal de gestión de Stripe.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
