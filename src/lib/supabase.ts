import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

let browserClient: SupabaseClient | null = null;

/**
 * Indica si Supabase está configurado con URL y clave pública anónima.
 * Si devuelve false, la app funciona al 100% en modo local/invitado.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL.trim() &&
      SUPABASE_ANON_KEY.trim() &&
      SUPABASE_URL.startsWith("http")
  );
}

/**
 * Devuelve un cliente singleton de Supabase para navegador, o null en modo local.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

/**
 * Cliente administrativo exclusivo de servidor (rutas API / webhooks).
 * Nunca se expone al navegador; devuelve null si falta SUPABASE_SERVICE_ROLE_KEY.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") return null;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Cliente de servidor con clave pública `anon` (y token de usuario opcional para RLS).
 * Útil como respaldo seguro para validar JWTs si `service_role` usa formato distinto o falta.
 */
export function getSupabaseServerAnonClient(
  accessToken?: string
): SupabaseClient | null {
  if (typeof window !== "undefined") return null;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL).trim();
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY
  ).trim();
  if (!url || !anonKey) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });
}

/**
 * Valida un JWT de Supabase en servidor probando primero `admin` y, si falla o falta,
 * haciendo fallback automático al cliente público `anon`.
 */
export async function verifySupabaseAccessToken(
  token: string
): Promise<{ user: User | null; error?: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { user: null, error: "Token vacío" };
  }

  const admin = getSupabaseAdminClient();
  if (admin) {
    try {
      const { data, error } = await admin.auth.getUser(cleanToken);
      if (!error && data?.user) {
        return { user: data.user };
      }
    } catch {
      // Continuar con fallback anon
    }
  }

  const anon = getSupabaseServerAnonClient();
  if (anon) {
    try {
      const { data, error } = await anon.auth.getUser(cleanToken);
      if (!error && data?.user) {
        return { user: data.user };
      }
      return { user: null, error: error?.message || "Sesión no válida" };
    } catch (err) {
      return {
        user: null,
        error: err instanceof Error ? err.message : "Error validando sesión",
      };
    }
  }

  return { user: null, error: "Supabase no configurado en servidor" };
}
