import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

const googlePlaySyncSchema = z.object({
  productId: z.string().min(2).max(120),
  purchaseToken: z.string().min(4).max(1024),
  orderId: z.string().max(128).nullable().optional(),
  active: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        error: "Inicia sesión para vincular tu suscripción de Google Play.",
      },
      { status: 401 }
    );
  }

  const { user } = await verifySupabaseAccessToken(token);
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        error: "Tu sesión ha caducado. Inicia sesión de nuevo para continuar.",
      },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "JSON inválido." },
      { status: 400 }
    );
  }

  const parsed = googlePlaySyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ||
          "Datos de compra de Google Play inválidos.",
      },
      { status: 400 }
    );
  }

  const userClient = getSupabaseServerAnonClient(token);
  if (!userClient) {
    return NextResponse.json(
      {
        ok: false,
        error: "El servicio de cuentas no está disponible temporalmente.",
      },
      { status: 503 }
    );
  }

  try {
    const { productId, purchaseToken, orderId, active } = parsed.data;
    const { data, error } = await userClient.rpc(
      "sync_google_play_subscription",
      {
        p_product_id: productId,
        p_purchase_token: purchaseToken,
        p_order_id: orderId ?? null,
        p_active: active,
      }
    );

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: `No se pudo sincronizar la suscripción de Google Play: ${error.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      active,
      tier: active ? "pro" : "free",
      status: active ? "active" : "canceled",
      provider: "google_play",
      productId,
      data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Error sincronizando la compra de Google Play.",
      },
      { status: 500 }
    );
  }
}
