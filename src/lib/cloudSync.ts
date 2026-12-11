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

const PROGRESS_PHOTOS_BUCKET = "progress-photos";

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

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return null;
    const mime = match[1] || "image/jpeg";
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Error convirtiendo imagen"));
    reader.readAsDataURL(blob);
  });
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCutoffDateKey(daysToKeep = 7): string {
  const d = new Date();
  d.setDate(d.getDate() - daysToKeep);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Guarda una copia en la nube (`public.user_backups`) con clave `"live"` + copia diaria `YYYY-MM-DD`.
 * - Usuarios Gratis: no sube fotos base64 (las fotos quedan seguras en local + backup JSON local).
 * - Usuarios PRO: sube además cada foto de progreso al bucket privado `progress-photos` en `${userId}/${date}_${id}.jpg`.
 */
export async function saveCloudBackup(
  userId: string,
  payload: CloudBackupPayload,
  options: { isPro: boolean }
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !userId) {
    return { ok: false, error: "Supabase no disponible o sin sesión." };
  }

  try {
    const nowIso = new Date().toISOString();
    const todayKey = getTodayDateKey();

    // Limpiar cualquier base64 pesado de las comidas en nube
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

    // Gestión de fotos corporales según plan
    let cloudPhotos: CloudBackupPayload["progressPhotos"] = undefined;
    if (options.isPro && Array.isArray(payload.progressPhotos)) {
      const processed: NonNullable<CloudBackupPayload["progressPhotos"]> = [];
      for (const photo of payload.progressPhotos) {
        const storagePath =
          photo.storagePath || `${userId}/${photo.date}_${photo.id}.jpg`;

        if (photo.imageDataUrl?.startsWith("data:image/")) {
          const blob = dataUrlToBlob(photo.imageDataUrl);
          if (blob) {
            await supabase.storage
              .from(PROGRESS_PHOTOS_BUCKET)
              .upload(storagePath, blob, {
                upsert: true,
                contentType: blob.type || "image/jpeg",
              });
          }
        }

        processed.push({
          id: photo.id,
          date: photo.date,
          weightKg: photo.weightKg,
          bodyFatPercent: photo.bodyFatPercent,
          waistCm: photo.waistCm,
          label: photo.label,
          notes: photo.notes,
          createdAt: photo.createdAt,
          storagePath,
        });
      }
      cloudPhotos = processed;
    }

    const sanitizedPayload: CloudBackupPayload = {
      version: payload.version || 3,
      updatedAt: nowIso,
      profile: payload.profile,
      goals: payload.goals,
      dailyLogs: cleanDailyLogs,
      ...(cloudPhotos ? { progressPhotos: cloudPhotos } : {}),
      savedRecipes: payload.savedRecipes || [],
      customFoods: payload.customFoods || [],
      favoriteFoodIds: payload.favoriteFoodIds || [],
      recentFoodIds: payload.recentFoodIds || [],
      savedFoodsCatalog: payload.savedFoodsCatalog || {},
    };

    // 1. Upsert snapshot en vivo ("live") + copia diaria ("YYYY-MM-DD")
    const { error: upsertErr } = await supabase.from("user_backups").upsert(
      [
        {
          user_id: userId,
          backup_key: "live",
          payload: sanitizedPayload,
          updated_at: nowIso,
        },
        {
          user_id: userId,
          backup_key: todayKey,
          payload: sanitizedPayload,
          updated_at: nowIso,
        },
      ],
      { onConflict: "user_id,backup_key" }
    );

    if (upsertErr) {
      return { ok: false, error: upsertErr.message };
    }

    // 2. Limpiar copias diarias con más de 7 días de antigüedad
    const cutoff = getCutoffDateKey(7);
    await supabase
      .from("user_backups")
      .delete()
      .eq("user_id", userId)
      .neq("backup_key", "live")
      .lt("backup_key", cutoff);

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
 * Descarga un snapshot desde `public.user_backups` (`"live"` o una fecha `YYYY-MM-DD`).
 * Si el usuario es PRO, restaura además sus fotos desde el bucket privado `progress-photos`.
 */
export async function loadCloudBackup(
  userId: string,
  backupKey = "live",
  options: { isPro: boolean } = { isPro: false }
): Promise<{
  ok: boolean;
  payload?: CloudBackupPayload & { hydratedPhotos?: ProgressPhoto[] };
  updatedAt?: string;
  error?: string;
}> {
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
      return { ok: false, error: "No existe copia en la nube para esa fecha." };
    }

    const rawPayload = data.payload as CloudBackupPayload;
    const hydratedPhotos: ProgressPhoto[] = [];

    if (options.isPro && Array.isArray(rawPayload.progressPhotos)) {
      for (const p of rawPayload.progressPhotos) {
        if (p.imageDataUrl) {
          hydratedPhotos.push({
            id: p.id,
            date: p.date,
            imageDataUrl: p.imageDataUrl,
            weightKg: p.weightKg,
            bodyFatPercent: p.bodyFatPercent,
            waistCm: p.waistCm,
            label: p.label,
            notes: p.notes,
            createdAt: p.createdAt,
          });
          continue;
        }
        if (p.storagePath) {
          try {
            const { data: blob } = await supabase.storage
              .from(PROGRESS_PHOTOS_BUCKET)
              .download(p.storagePath);
            if (blob) {
              const dataUrl = await blobToDataUrl(blob);
              if (dataUrl) {
                hydratedPhotos.push({
                  id: p.id,
                  date: p.date,
                  imageDataUrl: dataUrl,
                  weightKg: p.weightKg,
                  bodyFatPercent: p.bodyFatPercent,
                  waistCm: p.waistCm,
                  label: p.label,
                  notes: p.notes,
                  createdAt: p.createdAt,
                });
              }
            }
          } catch {
            // Ignorar foto individual si no existe en Storage
          }
        }
      }
    }

    return {
      ok: true,
      payload: {
        ...rawPayload,
        ...(hydratedPhotos.length > 0 ? { hydratedPhotos } : {}),
      },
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
 * Lista las últimas copias diarias fechadas (excluyendo `"live"`), ordenadas de más reciente a más antigua.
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
