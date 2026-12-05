import type { DailyLog, MealEntry, MealType } from "@/types/nutrition";

export interface HealthConnectBodyMetric {
  date: string; // YYYY-MM-DD
  weightKg?: number;
  bodyFatPct?: number;
  bodyFatPercent?: number;
  source?: string;
}

export interface HealthConnectStatus {
  available: boolean;
  installed: boolean;
  permissionsGranted: boolean;
  statusMessage: string;
}

export interface HealthConnectNutritionRecord {
  recordType: "NutritionRecord";
  startTime: string;
  endTime: string;
  mealType: number; // 1=Breakfast, 2=Lunch, 3=Dinner, 4=Snack
  name: string;
  energyKilocalories: number;
  proteinGrams: number;
  totalCarbohydrateGrams: number;
  totalFatGrams: number;
  dietaryFiberGrams?: number;
}

interface CapacitorHealthConnectBridgePlugin {
  isAvailable?: () => Promise<{
    available?: boolean;
    installed?: boolean;
    statusMessage?: string;
  }>;
  checkPermissions?: () => Promise<{
    granted?: boolean;
    permissionsGranted?: boolean;
  }>;
  requestPermissions?: () => Promise<{
    granted?: boolean;
    message?: string;
  }>;
  writeNutrition?: (payload: {
    name: string;
    mealType: number;
    energyKcal: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
    fiberGrams?: number;
    startTime: string;
    endTime: string;
  }) => Promise<{ ok?: boolean; synced?: boolean; message?: string }>;
  writeHydration?: (payload: {
    volumeMl: number;
    startTime: string;
    endTime: string;
  }) => Promise<{ ok?: boolean; synced?: boolean; message?: string }>;
  readBodyMetrics?: (payload?: {
    daysBack?: number;
  }) => Promise<
    | { metrics?: HealthConnectBodyMetric[] }
    | HealthConnectBodyMetric[]
  >;
}

interface LegacyNativeHealthBridge {
  isAvailable?: () => Promise<{
    available?: boolean;
    installed?: boolean;
    statusMessage?: string;
  }>;
  checkPermissions?: () => Promise<{ granted?: boolean }>;
  requestPermissions?: () => Promise<boolean | { granted?: boolean }>;
  syncNutrition?: (
    record: HealthConnectNutritionRecord
  ) => Promise<{ ok: boolean; message?: string }>;
  syncHydration?: (payload: {
    volumeMl: number;
    startTime: string;
    endTime: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  readBodyMetrics?: (daysBack?: number) => Promise<HealthConnectBodyMetric[]>;
}

declare global {
  interface Window {
    NutrievolutionHealth?: LegacyNativeHealthBridge;
    Capacitor?: {
      Plugins?: {
        HealthConnectBridge?: CapacitorHealthConnectBridgePlugin;
        HealthConnect?: CapacitorHealthConnectBridgePlugin;
      };
    };
  }
}

function getCapacitorBridge(): CapacitorHealthConnectBridgePlugin | null {
  if (typeof window === "undefined") return null;
  return (
    window.Capacitor?.Plugins?.HealthConnectBridge ??
    window.Capacitor?.Plugins?.HealthConnect ??
    null
  );
}

function getLegacyBridge(): LegacyNativeHealthBridge | null {
  if (typeof window === "undefined") return null;
  return window.NutrievolutionHealth ?? null;
}

function mapMealTypeToHealthConnect(mealType: MealType): number {
  switch (mealType) {
    case "breakfast":
      return 1;
    case "lunch":
      return 2;
    case "dinner":
      return 3;
    case "snack":
    default:
      return 4;
  }
}

export function toHealthConnectNutritionRecord(
  entry: MealEntry
): HealthConnectNutritionRecord {
  const start = entry.createdAt || `${entry.date}T12:00:00.000Z`;
  const endDate = new Date(new Date(start).getTime() + 15 * 60 * 1000);
  return {
    recordType: "NutritionRecord",
    startTime: start,
    endTime: Number.isNaN(endDate.getTime()) ? start : endDate.toISOString(),
    mealType: mapMealTypeToHealthConnect(entry.mealType),
    name: entry.name,
    energyKilocalories: Math.round(entry.calories),
    proteinGrams: Math.round(entry.protein * 10) / 10,
    totalCarbohydrateGrams: Math.round(entry.carbs * 10) / 10,
    totalFatGrams: Math.round(entry.fat * 10) / 10,
    ...(entry.fiber !== undefined
      ? { dietaryFiberGrams: Math.round(entry.fiber * 10) / 10 }
      : {}),
  };
}

/**
 * Comprueba si el entorno actual expone el puente nativo de Google Health Connect
 * (plugin Capacitor `HealthConnectBridge` o `window.NutrievolutionHealth`).
 */
export function isNativeHealthConnectAvailable(): boolean {
  return getCapacitorBridge() !== null || getLegacyBridge() !== null;
}

/**
 * Comprueba disponibilidad de Health Connect en Android y si los permisos ya están concedidos.
 */
export async function checkHealthConnectStatus(): Promise<HealthConnectStatus> {
  const cap = getCapacitorBridge();
  const legacy = getLegacyBridge();

  if (!cap && !legacy) {
    return {
      available: false,
      installed: false,
      permissionsGranted: false,
      statusMessage:
        "Navegador web detectado. La sincronización automática requiere la app Android de Nutrievolution con Google Health Connect.",
    };
  }

  try {
    let available = true;
    let installed = true;
    let statusMessage = "Google Health Connect disponible en este dispositivo.";

    if (cap?.isAvailable) {
      const avail = await cap.isAvailable();
      available = Boolean(avail?.available);
      installed = avail?.installed !== undefined ? Boolean(avail.installed) : available;
      if (avail?.statusMessage) statusMessage = avail.statusMessage;
    } else if (legacy?.isAvailable) {
      const avail = await legacy.isAvailable();
      available = Boolean(avail?.available);
      installed = avail?.installed !== undefined ? Boolean(avail.installed) : available;
      if (avail?.statusMessage) statusMessage = avail.statusMessage;
    }

    let permissionsGranted = false;
    if (available) {
      if (cap?.checkPermissions) {
        const perm = await cap.checkPermissions();
        permissionsGranted = Boolean(perm?.granted ?? perm?.permissionsGranted);
      } else if (legacy?.checkPermissions) {
        const perm = await legacy.checkPermissions();
        permissionsGranted = Boolean(perm?.granted);
      }
    }

    return {
      available,
      installed,
      permissionsGranted,
      statusMessage: !installed
        ? "Google Health Connect no está instalado en este teléfono Android. Instálalo desde Google Play."
        : permissionsGranted
          ? "Conectado con Google Health Connect y permisos activos."
          : statusMessage,
    };
  } catch (err) {
    return {
      available: false,
      installed: false,
      permissionsGranted: false,
      statusMessage:
        err instanceof Error
          ? err.message
          : "No se pudo comprobar el estado de Google Health Connect.",
    };
  }
}

/**
 * Abre la pantalla oficial de permisos de Google Health Connect en Android
 * (WRITE_NUTRITION, WRITE_HYDRATION, READ_WEIGHT, READ_BODY_FAT).
 */
export async function requestHealthConnectPermissions(): Promise<{
  granted: boolean;
  message?: string;
}> {
  const cap = getCapacitorBridge();
  const legacy = getLegacyBridge();

  if (!cap && !legacy) {
    return {
      granted: false,
      message:
        "Google Health Connect solo está disponible desde la app Android nativa de Nutrievolution.",
    };
  }

  try {
    if (cap?.requestPermissions) {
      const res = await cap.requestPermissions();
      return {
        granted: Boolean(res?.granted),
        message:
          res?.message ||
          (res?.granted
            ? "Permisos de Google Health Connect concedidos."
            : "Permisos de Google Health Connect no concedidos."),
      };
    }

    if (legacy?.requestPermissions) {
      const res = await legacy.requestPermissions();
      const granted =
        typeof res === "boolean" ? res : Boolean(res?.granted);
      return {
        granted,
        message: granted
          ? "Permisos de Google Health Connect concedidos."
          : "Permisos de Google Health Connect no concedidos.",
      };
    }

    return {
      granted: false,
      message: "El puente nativo no expone la solicitud de permisos.",
    };
  } catch (err) {
    return {
      granted: false,
      message:
        err instanceof Error
          ? err.message
          : "No se pudieron solicitar los permisos de Google Health Connect.",
    };
  }
}

/**
 * Escribe una comida (`NutritionRecord`) en Google Health Connect.
 */
export async function syncNutritionToHealthConnect(
  entry: MealEntry
): Promise<{ ok: boolean; synced: boolean; message: string }> {
  const cap = getCapacitorBridge();
  const legacy = getLegacyBridge();

  if (!cap && !legacy) {
    return {
      ok: false,
      synced: false,
      message:
        "La sincronización automática en segundo plano requiere la app Android con Google Health Connect.",
    };
  }

  const record = toHealthConnectNutritionRecord(entry);

  try {
    if (cap?.writeNutrition) {
      const res = await cap.writeNutrition({
        name: record.name,
        mealType: record.mealType,
        energyKcal: record.energyKilocalories,
        proteinGrams: record.proteinGrams,
        carbsGrams: record.totalCarbohydrateGrams,
        fatGrams: record.totalFatGrams,
        ...(record.dietaryFiberGrams !== undefined
          ? { fiberGrams: record.dietaryFiberGrams }
          : {}),
        startTime: record.startTime,
        endTime: record.endTime,
      });
      const ok = Boolean(res?.ok ?? res?.synced ?? true);
      return {
        ok,
        synced: ok,
        message:
          res?.message ||
          (ok
            ? "Comida sincronizada con Google Health Connect."
            : "No se pudo sincronizar la comida con Google Health Connect."),
      };
    }

    if (legacy?.syncNutrition) {
      const res = await legacy.syncNutrition(record);
      return {
        ok: Boolean(res?.ok),
        synced: Boolean(res?.ok),
        message:
          res?.message ||
          (res?.ok
            ? "Comida sincronizada con Google Health Connect."
            : "No se pudo sincronizar con Google Health Connect."),
      };
    }

    return {
      ok: false,
      synced: false,
      message: "El puente nativo no soporta escritura de nutrición.",
    };
  } catch (err) {
    return {
      ok: false,
      synced: false,
      message:
        err instanceof Error
          ? err.message
          : "Error al sincronizar nutrición con Google Health Connect.",
    };
  }
}

/**
 * Escribe hidratación (`HydrationRecord`) en Google Health Connect.
 */
export async function syncHydrationToHealthConnect(
  volumeMl: number,
  timestampIso?: string
): Promise<{ ok: boolean; synced: boolean; message: string }> {
  if (!Number.isFinite(volumeMl) || volumeMl <= 0) {
    return { ok: false, synced: false, message: "Volumen de agua inválido." };
  }

  const cap = getCapacitorBridge();
  const legacy = getLegacyBridge();

  if (!cap && !legacy) {
    return {
      ok: false,
      synced: false,
      message:
        "La sincronización de hidratación requiere la app Android con Google Health Connect.",
    };
  }

  const startTime = timestampIso || new Date().toISOString();
  const endDate = new Date(new Date(startTime).getTime() + 60 * 1000);
  const endTime = Number.isNaN(endDate.getTime())
    ? startTime
    : endDate.toISOString();

  try {
    if (cap?.writeHydration) {
      const res = await cap.writeHydration({
        volumeMl: Math.round(volumeMl),
        startTime,
        endTime,
      });
      const ok = Boolean(res?.ok ?? res?.synced ?? true);
      return {
        ok,
        synced: ok,
        message:
          res?.message ||
          (ok
            ? "Hidratación sincronizada con Google Health Connect."
            : "No se pudo sincronizar la hidratación."),
      };
    }

    if (legacy?.syncHydration) {
      const res = await legacy.syncHydration({
        volumeMl: Math.round(volumeMl),
        startTime,
        endTime,
      });
      return {
        ok: Boolean(res?.ok),
        synced: Boolean(res?.ok),
        message:
          res?.message ||
          (res?.ok
            ? "Hidratación sincronizada con Google Health Connect."
            : "No se pudo sincronizar la hidratación."),
      };
    }

    return {
      ok: false,
      synced: false,
      message: "El puente nativo no soporta escritura de hidratación.",
    };
  } catch (err) {
    return {
      ok: false,
      synced: false,
      message:
        err instanceof Error
          ? err.message
          : "Error al sincronizar hidratación con Google Health Connect.",
    };
  }
}

/**
 * Lee peso (`WeightRecord`) y % grasa corporal (`BodyFatRecord`) de los últimos `daysBack` días
 * desde Google Health Connect (básculas inteligentes y otras apps de salud).
 */
export async function readBodyMetricsFromHealthConnect(
  daysBack = 30
): Promise<{
  ok: boolean;
  metrics: HealthConnectBodyMetric[];
  message: string;
}> {
  const cap = getCapacitorBridge();
  const legacy = getLegacyBridge();

  if (!cap && !legacy) {
    return {
      ok: false,
      metrics: [],
      message:
        "Puente nativo de Google Health Connect no detectado en este navegador. Puedes importar tu archivo CSV/JSON de Health Connect o báscula inteligente justo abajo.",
    };
  }

  try {
    let rawList: HealthConnectBodyMetric[] = [];
    if (cap?.readBodyMetrics) {
      const res = await cap.readBodyMetrics({ daysBack });
      rawList = Array.isArray(res) ? res : res?.metrics ?? [];
    } else if (legacy?.readBodyMetrics) {
      const res = await legacy.readBodyMetrics(daysBack);
      rawList = Array.isArray(res) ? res : [];
    }

    const normalized: HealthConnectBodyMetric[] = rawList
      .filter((m) => m && typeof m.date === "string" && m.date.trim().length > 0)
      .map((m) => {
        const fat = m.bodyFatPct ?? m.bodyFatPercent;
        return {
          date: m.date.slice(0, 10),
          ...(m.weightKg && m.weightKg > 0
            ? { weightKg: Math.round(m.weightKg * 10) / 10 }
            : {}),
          ...(fat && fat > 0
            ? {
                bodyFatPct: Math.round(fat * 10) / 10,
                bodyFatPercent: Math.round(fat * 10) / 10,
              }
            : {}),
          source: m.source || "health_connect",
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      ok: true,
      metrics: normalized,
      message:
        normalized.length > 0
          ? `Sincronizados ${normalized.length} registros corporales desde Google Health Connect.`
          : "No se encontraron registros recientes de peso o grasa corporal en Google Health Connect.",
    };
  } catch (err) {
    return {
      ok: false,
      metrics: [],
      message:
        err instanceof Error
          ? err.message
          : "No se pudieron leer las métricas de Google Health Connect.",
    };
  }
}

/**
 * Genera y descarga un archivo JSON estructurado compatible con `NutritionRecord`
 * de Google Health Connect a partir de los registros diarios del usuario.
 */
export function exportNutritionForHealthConnect(
  dailyLogs: Record<string, DailyLog>
): { filename: string; count: number; json: string } {
  const records: HealthConnectNutritionRecord[] = [];
  const sortedDates = Object.keys(dailyLogs).sort();

  for (const date of sortedDates) {
    const log = dailyLogs[date];
    if (!log?.meals?.length) continue;
    for (const meal of log.meals) {
      records.push(toHealthConnectNutritionRecord(meal));
    }
  }

  const payload = {
    schema: "androidx.health.connect.client.records.NutritionRecord",
    sourceApp: "Nutrievolution",
    exportedAt: new Date().toISOString(),
    totalRecords: records.length,
    records,
  };

  const json = JSON.stringify(payload, null, 2);
  const today = new Date().toISOString().slice(0, 10);
  const filename = `nutrievolution-health-connect-${today}.json`;

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return { filename, count: records.length, json };
}

function normalizeDateString(raw: string): string | null {
  const trimmed = raw.trim();
  const iso = trimmed.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const eu = trimmed.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (eu) {
    return `${eu[3]}-${eu[2].padStart(2, "0")}-${eu[1].padStart(2, "0")}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseOptionalNumber(raw: unknown): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw === "string") {
    const cleaned = raw.replace(",", ".").replace(/[^\d.]/g, "");
    const n = Number(cleaned);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return undefined;
}

/**
 * Importa registros de peso (kg) y % grasa corporal desde exportaciones CSV o JSON
 * de Google Health Connect, Mi Fit / Zepp, Withings, Garmin o Samsung Health.
 */
export function parseHealthConnectBodyImport(
  text: string
): HealthConnectBodyMetric[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const byDate = new Map<string, HealthConnectBodyMetric>();

  // 1. Intento JSON (Health Connect records o array genérico)
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : typeof parsed === "object" &&
            parsed !== null &&
            "records" in parsed &&
            Array.isArray((parsed as { records: unknown[] }).records)
          ? (parsed as { records: unknown[] }).records
          : [];

      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const dateStr = normalizeDateString(
          String(
            rec.date ?? rec.time ?? rec.startTime ?? rec.timestamp ?? ""
          )
        );
        if (!dateStr) continue;

        const weightObj = rec.weight as Record<string, unknown> | undefined;
        const weightKg = parseOptionalNumber(
          rec.weightKg ??
            rec.weight_kg ??
            rec.peso ??
            weightObj?.inKilograms ??
            rec.weight
        );
        const bodyFatPercent = parseOptionalNumber(
          rec.bodyFatPercent ??
            rec.bodyFatPct ??
            rec.body_fat_pct ??
            rec.bodyFat ??
            rec.percentage ??
            rec.grasa
        );

        if (weightKg || bodyFatPercent) {
          const prev = byDate.get(dateStr) ?? {
            date: dateStr,
            source: "health_connect",
          };
          byDate.set(dateStr, {
            ...prev,
            ...(weightKg && weightKg >= 25 && weightKg <= 300
              ? { weightKg: Math.round(weightKg * 10) / 10 }
              : {}),
            ...(bodyFatPercent && bodyFatPercent >= 3 && bodyFatPercent <= 70
              ? {
                  bodyFatPct: Math.round(bodyFatPercent * 10) / 10,
                  bodyFatPercent: Math.round(bodyFatPercent * 10) / 10,
                }
              : {}),
          });
        }
      }

      return Array.from(byDate.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      );
    } catch {
      // Continuar con parser CSV
    }
  }

  // 2. Parser CSV (soporta separador coma o punto y coma)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0]
    .split(sep)
    .map((h) => h.replace(/^["']|["']$/g, "").trim().toLowerCase());

  const dateIdx = headers.findIndex((h) =>
    /date|fecha|time|timestamp|dia/.test(h)
  );
  const weightIdx = headers.findIndex((h) => /weight|peso|kg/.test(h));
  const fatIdx = headers.findIndex((h) => /fat|grasa|bf/.test(h));

  if (dateIdx === -1 || (weightIdx === -1 && fatIdx === -1)) return [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(sep)
      .map((c) => c.replace(/^["']|["']$/g, "").trim());
    const dateStr = normalizeDateString(cols[dateIdx] || "");
    if (!dateStr) continue;

    const weightKg =
      weightIdx >= 0 ? parseOptionalNumber(cols[weightIdx]) : undefined;
    const bodyFatPercent =
      fatIdx >= 0 ? parseOptionalNumber(cols[fatIdx]) : undefined;

    if (weightKg || bodyFatPercent) {
      const prev = byDate.get(dateStr) ?? {
        date: dateStr,
        source: "csv_import",
      };
      byDate.set(dateStr, {
        ...prev,
        ...(weightKg && weightKg >= 25 && weightKg <= 300
          ? { weightKg: Math.round(weightKg * 10) / 10 }
          : {}),
        ...(bodyFatPercent && bodyFatPercent >= 3 && bodyFatPercent <= 70
          ? {
              bodyFatPct: Math.round(bodyFatPercent * 10) / 10,
              bodyFatPercent: Math.round(bodyFatPercent * 10) / 10,
            }
          : {}),
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}
