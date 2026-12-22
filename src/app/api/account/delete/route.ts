import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  getSupabaseServerAnonClient,
  verifySupabaseAccessToken,
} from "@/lib/supabase";

/**
 * Eliminación real y definitiva de cuenta y todos los datos asociados (RGPD / Google Play Data Safety).
 * - Si el usuario tiene sesión Supabase (Bearer token):
 *   1. Valida el token y ejecuta el RPC SECURITY DEFINER `public.delete_my_account()` con el JWT del usuario
 *      (borra todas las tablas de datos + `auth.users` sin depender de `SUPABASE_SERVICE_ROLE_KEY`).
 *   2. Si además existe `admin`, limpia archivos residuales del bucket `progress-photos` en silencio.
 *   3. Si el RPC falla, devuelve HTTP 500 con error claro (NUNCA finge éxito).
 * - Si no viene token (modo local/invitado sin cuenta): confirma el borrado local en el dispositivo.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return NextResponse.json({
      deleted: true,
      mode: "local",
      message:
        "Todos los datos locales del dispositivo han sido eliminados. Si tenías una cuenta en la nube sin sesión activa, escríbenos a josejavier.fernandezroman@gmail.com.",
    });
  }

  try {
    const { user } = await verifySupabaseAccessToken(token);
    if (!user) {
      return NextResponse.json(
        {
          deleted: false,
          error:
            "Tu sesión ha caducado o no es válida. Inicia sesión de nuevo para confirmar la eliminación definitiva de tu cuenta.",
        },
        { status: 401 }
      );
    }

    const userClient = getSupabaseServerAnonClient(token);
    if (!userClient) {
      return NextResponse.json(
        {
          deleted: false,
          error: "El servicio de cuentas no está configurado en el servidor.",
        },
        { status: 503 }
      );
    }

    // 1. Limpieza opcional de archivos en Storage si el cliente admin está disponible
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: files } = await admin.storage
          .from("progress-photos")
          .list(user.id, { limit: 1000 });
        if (files && files.length > 0) {
          const paths = files.map((f) => `${user.id}/${f.name}`);
          await admin.storage.from("progress-photos").remove(paths);
        }
      } catch {
        // Silencioso: no bloquear el borrado de cuenta si el bucket está vacío o no existe
      }
    }

    // 2. Ejecutar RPC SECURITY DEFINER `delete_my_account()` (borra tablas + auth.users)
    const { error: rpcErr } = await userClient.rpc("delete_my_account");
    if (rpcErr) {
      return NextResponse.json(
        {
          deleted: false,
          error: `No se pudo eliminar definitivamente tu cuenta en la nube: ${rpcErr.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      deleted: true,
      mode: "cloud",
      message:
        "Tu cuenta y todos tus datos asociados en la nube han sido eliminados permanentemente.",
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Error inesperado al eliminar la cuenta.";
    return NextResponse.json({ deleted: false, error: msg }, { status: 500 });
  }
}
