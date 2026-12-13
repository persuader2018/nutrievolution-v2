import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";

const portalSchema = z.object({
  customerId: z.string().max(128).optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
});

async function resolveCustomerInActiveMode(
  stripe: Stripe,
  customerId?: string,
  email?: string
): Promise<string | null> {
  if (customerId?.trim()) {
    try {
      const c = await stripe.customers.retrieve(customerId.trim());
      if (c && !("deleted" in c && c.deleted)) {
        return c.id;
      }
    } catch {
      // Puede ser un ID de otro modo (Live vs Test); buscar por email
    }
  }

  if (email?.trim()) {
    const list = await stripe.customers.list({
      email: email.trim().toLowerCase(),
      limit: 5,
    });
    if (list.data.length > 0) {
      // Priorizar el cliente que tenga una suscripción activa/trialing
      for (const cust of list.data) {
        const subs = await stripe.subscriptions.list({
          customer: cust.id,
          limit: 1,
        });
        if (subs.data.length > 0) return cust.id;
      }
      return list.data[0].id;
    }
  }

  return null;
}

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
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parámetros inválidos para abrir el portal de suscripción." },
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
    const resolvedCustomerId = await resolveCustomerInActiveMode(
      stripe,
      parsed.data.customerId || undefined,
      parsed.data.email || undefined
    );

    if (!resolvedCustomerId) {
      return NextResponse.json(
        {
          error:
            "No se encontró ninguna suscripción de Stripe asociada a tu cuenta en el modo actual.",
        },
        { status: 404 }
      );
    }

    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: resolvedCustomerId,
        return_url: `${appUrl}/cuenta?portal=returned`,
      });
      return NextResponse.json({ url: session.url });
    } catch (portalErr) {
      const errMsg = portalErr instanceof Error ? portalErr.message : "";
      // En Modo Prueba, si aún no hay configuración por defecto del Billing Portal, crearla automáticamente
      if (
        errMsg.toLowerCase().includes("configuration") ||
        errMsg.toLowerCase().includes("portal")
      ) {
        const config = await stripe.billingPortal.configurations.create({
          business_profile: {
            headline: "Gestiona tu suscripción de Nutrievolution PRO",
          },
          features: {
            subscription_cancel: {
              enabled: true,
              mode: "at_period_end",
            },
            invoice_history: { enabled: true },
            payment_method_update: { enabled: true },
          },
        });

        const session = await stripe.billingPortal.sessions.create({
          customer: resolvedCustomerId,
          configuration: config.id,
          return_url: `${appUrl}/cuenta?portal=returned`,
        });
        return NextResponse.json({ url: session.url });
      }
      throw portalErr;
    }
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo abrir el portal de gestión de Stripe.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
