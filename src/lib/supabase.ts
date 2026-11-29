import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!SUPABASE_URL.trim() || !serviceKey.trim()) return null;

  return createClient(SUPABASE_URL, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
