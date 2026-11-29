import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * Eliminación inmediata de cuenta y todos los datos asociados (RGPD / Google Play Data Safety).
 * - Si el usuario tiene sesión Supabase (Bearer token) y SUPABASE_SERVICE_ROLE_KEY está configurada:
 *   elimina sus archivos en Storage (`progress-photos`), sus filas (ON DELETE CASCADE) y su usuario en Auth.
 * - Si la app está en modo local/invitado o sin Supabase configurado:
 *   confirma el borrado local en el dispositivo.
 */
export async function POST(req: NextRequest) {
  const admin = getSupabaseAdminClient();
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!admin || !token) {
    return NextResponse.json({
      deleted: true,
      mode: "local",
      message:
        "Todos los datos locales del dispositivo pueden eliminarse de forma inmediata. Si tienes una cuenta en la nube sin sesión activa, escribe a josejavier.fernandezroman@gmail.com.",
    });
  }

  try {
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData.user) {
      return NextResponse.json(
        { error: "Sesión no válida o caducada. Inicia sesión de nuevo para confirmar la baja." },
        { status: 401 }
      );
    }

    const userId = userData.user.id;

    // 1. Eliminar fotos en el bucket privado progress-photos/<userId>/*
    const { data: files } = await admin.storage
      .from("progress-photos")
      .list(userId, { limit: 1000 });
    if (files && files.length > 0) {
      const paths = files.map((f) => `${userId}/${f.name}`);
      await admin.storage.from("progress-photos").remove(paths);
    }

    // 2. Eliminar usuario de Supabase Auth (borra en cascada profiles, daily_logs, meals, progress_photos, saved_recipes, subscriptions, ai_usage)
    const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
    if (deleteErr) {
      return NextResponse.json(
        { error: `No se pudo eliminar la cuenta en la nube: ${deleteErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      deleted: true,
      mode: "cloud",
      message:
        "Tu cuenta y todos tus datos asociados (diario, historial, recetas y fotos de progreso) han sido eliminados permanentemente.",
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error inesperado al procesar la baja.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
