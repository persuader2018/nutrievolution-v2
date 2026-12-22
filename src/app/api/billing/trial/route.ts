import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  return auth.replace(/^Bearer\s+/i, "").trim();
}

interface ActivateTrialRpcRow {
  ok?: boolean;
  status?: string;
  trial_ends_at?: string | null;
  already_active?: boolean;
  trial_used?: boolean;
  message?: string;
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Inicia sesión con tu cuenta para activar los 3 meses gratis sin tarjeta.",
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
    const { data, error } = await userClient.rpc("activate_free_pro_trial");
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: `No se pudo activar la prueba gratuita: ${error.message}`,
        },
        { status: 500 }
      );
    }

    const row = (
      Array.isArray(data) ? data[0] : data
    ) as ActivateTrialRpcRow | null;

    if (row?.ok) {
      const status = row.status === "active" ? "active" : "trialing";
      return NextResponse.json({
        ok: true,
        active: true,
        tier: "pro",
        status,
        provider: "manual",
        trialUsed: true,
        trialExpired: false,
        trialEndsAt: row.trial_ends_at ?? undefined,
        alreadyActive: Boolean(row.already_active),
        cancelAtPeriodEnd: false,
      });
    }

    if (row?.trial_used) {
      return NextResponse.json(
        {
          ok: false,
          active: false,
          tier: "free",
          trialUsed: true,
          trialExpired: true,
          trialEndsAt: row.trial_ends_at ?? undefined,
          error:
            "Esta cuenta ya ha disfrutado de los 3 meses gratis. El precio posterior de Nutrievolution PRO es 1,99 €/mes.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error:
          row?.message ||
          "No se pudo activar la prueba gratuita de 3 meses en este momento.",
      },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Error al activar los 3 meses gratis.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Inicia sesión para gestionar tu suscripción PRO." },
      { status: 401 }
    );
  }

  const { user } = await verifySupabaseAccessToken(token);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sesión no válida o caducada." },
      { status: 401 }
    );
  }

  const userClient = getSupabaseServerAnonClient(token);
  if (!userClient) {
    return NextResponse.json(
      { ok: false, error: "El servicio no está disponible temporalmente." },
      { status: 503 }
    );
  }

  try {
    const { error } = await userClient.rpc("cancel_free_pro_trial");
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: `No se pudo dar de baja PRO en este momento: ${error.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      active: false,
      tier: "free",
      status: "canceled",
      provider: "none",
      trialUsed: true,
      cancelAtPeriodEnd: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Error al cancelar la prueba gratuita.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  return DELETE(req);
}
