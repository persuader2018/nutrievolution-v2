"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  DailyLog,
  FoodItem,
  MetabolicGoals,
  ProgressPhoto,
  SavedRecipe,
  UserProfile,
} from "@/types/nutrition";

export interface CloudBackupPayload {
  version: number;
  updatedAt: string;
  profile: UserProfile;
  goals: MetabolicGoals;
  dailyLogs: Record<string, DailyLog>;
  /** Las fotos corporales NUNCA se suben a la nube; permanecen solo en el dispositivo local. */
  progressPhotos?: Array<
    Omit<ProgressPhoto, "imageDataUrl"> & {
      imageDataUrl?: string;
      storagePath?: string;
    }
  >;
  savedRecipes: SavedRecipe[];
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  recentFoodIds: string[];
  savedFoodsCatalog: Record<string, FoodItem>;
}

export interface CloudDailyBackupItem {
  backupKey: string;
  updatedAt: string;
}

const ANDROID_OAUTH_REDIRECT = "app.vercel.nutrievolution_ten://auth-callback";

interface CapacitorOAuthWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      PlayBillingBridge?: unknown;
      Browser?: {
        open: (options: { url: string }) => Promise<void>;
        close?: () => Promise<void>;
      };
      App?: {
        addListener: (
          eventName: "appUrlOpen",
          listenerFunc: (event: { url: string }) => void
        ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
      };
    };
  };
}

function getCapacitorGlobal() {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as CapacitorOAuthWindow).Capacitor;
}

/**
 * Detecta si la app corre dentro de Capacitor nativo Android.
 */
export function isNativeCapacitorApp(): boolean {
  const cap = getCapacitorGlobal();
  if (!cap) return false;
  try {
    if (typeof cap.isNativePlatform === "function") {
      return cap.isNativePlatform();
    }
    return Boolean(cap.Plugins?.Browser || cap.Plugins?.PlayBillingBridge);
  } catch {
    return false;
  }
}

/**
 * Inicia sesión con Google OAuth tanto en Web como en Android Capacitor (Chrome Custom Tabs).
 */
export async function signInWithGoogle(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      error: "El servicio de cuentas no está disponible en este momento.",
    };
  }

  try {
    const isNative = isNativeCapacitorApp();
    if (isNative) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: ANDROID_OAUTH_REDIRECT,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        return {
          ok: false,
          error:
            error?.message || "No se pudo iniciar el acceso con Google.",
        };
      }

      const browserPlugin = getCapacitorGlobal()?.Plugins?.Browser;
      if (browserPlugin?.open) {
        await browserPlugin.open({ url: data.url });
      } else {
        window.location.href = data.url;
      }
      return { ok: true };
    }

    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo conectar con Google.",
    };
  }
}

/**
 * Registra el listener nativo `appUrlOpen` de Capacitor para completar Google OAuth
 * al volver desde Chrome Custom Tabs (`app.vercel.nutrievolution_ten://auth-callback`).
 */
export function setupNativeOAuthListener(
  onAuthenticated?: () => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const appPlugin = getCapacitorGlobal()?.Plugins?.App;
  if (!appPlugin?.addListener) return () => {};

  let cleanupFn: (() => void) | null = null;

  const handleUrl = async (event: { url?: string }) => {
    const rawUrl = event?.url || "";
    if (!rawUrl.startsWith(ANDROID_OAUTH_REDIRECT)) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const parsed = new URL(rawUrl);
      const code = parsed.searchParams.get("code");

      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      } else if (parsed.hash) {
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
        }
      }

      try {
        await getCapacitorGlobal()?.Plugins?.Browser?.close?.();
      } catch {
        // Silencioso
      }

      onAuthenticated?.();
    } catch {
      // Silencioso
    }
  };

  try {
    const maybeHandle = appPlugin.addListener("appUrlOpen", handleUrl);
    if (maybeHandle && typeof (maybeHandle as Promise<unknown>).then === "function") {
      void (maybeHandle as Promise<{ remove: () => Promise<void> }>).then(
        (h) => {
          cleanupFn = () => {
            void h.remove();
          };
        }
      );
    } else if (maybeHandle && "remove" in maybeHandle) {
      cleanupFn = () => {
        maybeHandle.remove();
      };
    }
  } catch {
    // Silencioso
  }

  return () => {
    cleanupFn?.();
  };
}

/**
 * Obtiene un JWT `access_token` fresco de la sesión actual de Supabase (o null si no hay sesión).
 * Si el token está caducado o a menos de 90s de caducar (o `forceRefresh: true`),
 * refresca automáticamente la sesión con `supabase.auth.refreshSession()`.
 */
export async function getSupabaseAccessToken(options?: {
  forceRefresh?: boolean;
}): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const session = data.session;

    const nowMs = Date.now();
    const expiresAtMs =
      typeof session?.expires_at === "number" ? session.expires_at * 1000 : 0;
    const isExpiringSoon =
      !session?.access_token || !expiresAtMs || expiresAtMs <= nowMs + 90_000;

    if (options?.forceRefresh || isExpiringSoon) {
      const { data: refreshed, error } = await supabase.auth.refreshSession();
      if (!error && refreshed.session?.access_token) {
        return refreshed.session.access_token;
      }
    }

    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Envuelve `fetch` adjuntando `Authorization: Bearer <token>` fresco.
 * Si el servidor responde `401`, refresca la sesión de Supabase y reintenta 1 vez automáticamente.
 */
export async function fetchWithAuth(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const buildHeaders = (token: string | null): Headers => {
    const headers = new Headers(init.headers);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  };

  const token = await getSupabaseAccessToken();
  const firstRes = await fetch(input, {
    ...init,
    headers: buildHeaders(token),
  });

  if (firstRes.status !== 401) {
    return firstRes;
  }

  const freshToken = await getSupabaseAccessToken({ forceRefresh: true });
  if (!freshToken || freshToken === token) {
    return firstRes;
  }

  return fetch(input, {
    ...init,
    headers: buildHeaders(freshToken),
  });
}

/**
 * Sincronización automática silenciosa en la nube (`public.user_backups`, `backup_key = "live"`).
 * Guarda exclusivamente datos de texto y numéricos (`profile`, `goals`, `dailyLogs` sin fotos base64,
 * `savedRecipes`, `customFoods`, `favoriteFoodIds`, `recentFoodIds`, `savedFoodsCatalog`).
 * Las fotos corporales (`progressPhotos`) NUNCA se suben a la nube; permanecen solo en el dispositivo local.
 */
export async function saveCloudBackup(
  userId: string,
  payload: CloudBackupPayload,
  _options?: { isPro?: boolean }
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  void _options;
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !userId) {
    return { ok: false, error: "Supabase no disponible o sin sesión." };
  }

  try {
    const nowIso = new Date().toISOString();

    // Limpiar cualquier base64 de las comidas antes de subir a la nube
    const cleanDailyLogs: Record<string, DailyLog> = {};
    for (const [dateKey, log] of Object.entries(payload.dailyLogs || {})) {
      cleanDailyLogs[dateKey] = {
        ...log,
        meals: (log.meals || []).map((m) =>
          m.imageUrl?.startsWith("data:image/")
            ? { ...m, imageUrl: undefined }
            : m
        ),
      };
    }

    const sanitizedPayload: CloudBackupPayload = {
      version: payload.version || 3,
      updatedAt: nowIso,
      profile: payload.profile,
      goals: payload.goals,
      dailyLogs: cleanDailyLogs,
      savedRecipes: payload.savedRecipes || [],
      customFoods: payload.customFoods || [],
      favoriteFoodIds: payload.favoriteFoodIds || [],
      recentFoodIds: payload.recentFoodIds || [],
      savedFoodsCatalog: payload.savedFoodsCatalog || {},
    };

    const { error: upsertErr } = await supabase.from("user_backups").upsert(
      {
        user_id: userId,
        backup_key: "live",
        payload: sanitizedPayload,
        updated_at: nowIso,
      },
      { onConflict: "user_id,backup_key" }
    );

    if (upsertErr) {
      return { ok: false, error: upsertErr.message };
    }

    return { ok: true, updatedAt: nowIso };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo guardar la copia en la nube.",
    };
  }
}

/**
 * Descarga el snapshot `"live"` (o una clave específica) desde `public.user_backups`.
 * Conserva siempre intactas las fotos corporales locales del dispositivo.
 */
export async function loadCloudBackup(
  userId: string,
  backupKey = "live",
  _options?: { isPro?: boolean }
): Promise<{
  ok: boolean;
  payload?: CloudBackupPayload;
  updatedAt?: string;
  error?: string;
}> {
  void _options;
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !userId) {
    return { ok: false, error: "Supabase no disponible o sin sesión." };
  }

  try {
    const { data, error } = await supabase
      .from("user_backups")
      .select("payload, updated_at")
      .eq("user_id", userId)
      .eq("backup_key", backupKey)
      .maybeSingle();

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.payload) {
      return { ok: false, error: "No existe copia en la nube todavía." };
    }

    return {
      ok: true,
      payload: data.payload as CloudBackupPayload,
      updatedAt: data.updated_at,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo cargar la copia en la nube.",
    };
  }
}

/**
 * Mantenido por compatibilidad con el store; lista snapshots fechados si existieran.
 */
export async function listCloudDailyBackups(
  userId: string
): Promise<CloudDailyBackupItem[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !userId) return [];

  try {
    const { data, error } = await supabase
      .from("user_backups")
      .select("backup_key, updated_at")
      .eq("user_id", userId)
      .neq("backup_key", "live")
      .order("backup_key", { ascending: false })
      .limit(7);

    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      backupKey: String(row.backup_key),
      updatedAt: String(row.updated_at),
    }));
  } catch {
    return [];
  }
}
