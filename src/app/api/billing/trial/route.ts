import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient, verifySupabaseAccessToken } from "@/lib/supabase";

const TRIAL_DAYS = 90;
const TRIAL_PROVIDER_SUB_ID = "free_trial_90d";

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  return auth.replace(/^Bearer\s+/i, "").trim();
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Inicia sesión con tu cuenta para activar los 3 meses gratis PRO." },
      { status: 401 }
    );
  }

  const { user } = await verifySupabaseAccessToken(token);
  if (!user) {
    return NextResponse.json(
      { error: "Tu sesión ha caducado. Inicia sesión de nuevo para continuar." },
      { status: 401 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "El servicio de cuentas no está disponible temporalmente." },
      { status: 503 }
    );
  }

  try {
    // 1. Comprobar marca anti-trampas en app_metadata del usuario (inmutable desde cliente)
    const { data: adminUserData } = await admin.auth.admin.getUserById(user.id);
    const appMeta = (adminUserData?.user?.app_metadata ?? user.app_metadata ?? {}) as Record<
      string,
      unknown
    >;

    const metaTrialUsed = appMeta.pro_trial_used === true;

    // 2. Comprobar también en la tabla public.subscriptions si ya tuvo prueba o suscripción previa
    const { data: existingSub } = await admin
      .from("subscriptions")
      .select(
        "plan, status, provider, provider_subscription_id, current_period_start, current_period_end, cancel_at_period_end"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    const dbTrialUsed = Boolean(
      existingSub &&
        (existingSub.provider_subscription_id === TRIAL_PROVIDER_SUB_ID ||
          existingSub.current_period_start !== null)
    );

    if (metaTrialUsed || dbTrialUsed) {
      return NextResponse.json(
        {
          error:
            "Esta cuenta ya ha disfrutado de los 3 meses gratis. Puedes continuar en Nutrievolution PRO por 2,99 €/mes.",
          trialUsed: true,
          trialEndsAt:
            existingSub?.current_period_end ||
            (typeof appMeta.pro_trial_ends_at === "string"
              ? appMeta.pro_trial_ends_at
              : undefined),
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
    const nowIso = now.toISOString();
    const trialEndIso = trialEnd.toISOString();

    const { error: upsertErr } = await admin.from("subscriptions").upsert(
      {
        user_id: user.id,
        plan: "pro_monthly",
        status: "trialing",
        provider: "manual",
        provider_customer_id: null,
        provider_subscription_id: TRIAL_PROVIDER_SUB_ID,
        current_period_start: nowIso,
        current_period_end: trialEndIso,
        cancel_at_period_end: false,
      },
      { onConflict: "user_id" }
    );

    if (upsertErr) {
      return NextResponse.json(
        { error: "No se pudo guardar la activación de los 3 meses gratis." },
        { status: 500 }
      );
    }

    // Marcar irreversiblemente en app_metadata que esta cuenta ya usó sus 90 días gratis
    await admin.auth.admin.updateUserById(user.id, {
      app_metadata: {
        ...appMeta,
        pro_trial_used: true,
        pro_trial_started_at: nowIso,
        pro_trial_ends_at: trialEndIso,
      },
    });

    return NextResponse.json({
      ok: true,
      active: true,
      tier: "pro",
      status: "trialing",
      provider: "manual",
      trialUsed: true,
      trialEndsAt: trialEndIso,
      cancelAtPeriodEnd: false,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al activar los 3 meses gratis.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Inicia sesión para gestionar tu prueba gratuita." },
      { status: 401 }
    );
  }

  const { user } = await verifySupabaseAccessToken(token);
  if (!user) {
    return NextResponse.json(
      { error: "Sesión no válida o caducada." },
      { status: 401 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "El servicio no está disponible temporalmente." },
      { status: 503 }
    );
  }

  try {
    const { data: existingSub } = await admin
      .from("subscriptions")
      .select("plan, status, provider, current_period_end")
      .eq("user_id", user.id)
      .maybeSingle();

    if (
      !existingSub ||
      existingSub.provider !== "manual" ||
      existingSub.status !== "trialing"
    ) {
      return NextResponse.json(
        { error: "No tienes una prueba gratuita activa para cancelar." },
        { status: 400 }
      );
    }

    const { error: updateErr } = await admin
      .from("subscriptions")
      .update({ cancel_at_period_end: true })
      .eq("user_id", user.id);

    if (updateErr) {
      return NextResponse.json(
        { error: "No se pudo cancelar la prueba en este momento." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      active: true,
      tier: "pro",
      status: "trialing",
      provider: "manual",
      trialUsed: true,
      trialEndsAt: existingSub.current_period_end ?? undefined,
      cancelAtPeriodEnd: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al cancelar la prueba gratuita.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  return PATCH(req);
}
