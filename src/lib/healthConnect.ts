import type { DailyLog, MealEntry, MealType } from "@/types/nutrition";

export interface HealthConnectBodyMetric {
  date: string; // YYYY-MM-DD
  weightKg?: number;
  bodyFatPercent?: number;
  source?: string;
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

interface NativeHealthBridge {
  syncNutrition?: (record: HealthConnectNutritionRecord) => Promise<{ ok: boolean; message?: string }>;
  readBodyMetrics?: () => Promise<HealthConnectBodyMetric[]>;
  requestPermissions?: () => Promise<boolean>;
}

declare global {
  interface Window {
    NutrievolutionHealth?: NativeHealthBridge;
    Capacitor?: {
      Plugins?: {
        HealthConnect?: NativeHealthBridge;
      };
    };
  }
}

function getNativeBridge(): NativeHealthBridge | null {
  if (typeof window === "undefined") return null;
  if (window.NutrievolutionHealth) return window.NutrievolutionHealth;
  if (window.Capacitor?.Plugins?.HealthConnect) {
    return window.Capacitor.Plugins.HealthConnect;
  }
  return null;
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
 * (paquete Android con Capacitor / WebView bridge).
 */
export function isNativeHealthConnectAvailable(): boolean {
  return getNativeBridge() !== null;
}

/**
 * Envía una comida al puente nativo de Google Health Connect si está disponible.
 */
export async function syncNutritionToHealthConnect(
  entry: MealEntry
): Promise<{ ok: boolean; synced: boolean; message: string }> {
  const bridge = getNativeBridge();
  if (!bridge?.syncNutrition) {
    return {
      ok: false,
      synced: false,
      message:
        "La sincronización automática en segundo plano requiere la app Android con el puente nativo de Google Health Connect.",
    };
  }

  try {
    const record = toHealthConnectNutritionRecord(entry);
    const res = await bridge.syncNutrition(record);
    return {
      ok: Boolean(res?.ok),
      synced: Boolean(res?.ok),
      message:
        res?.message ||
        (res?.ok
          ? "Comida sincronizada con Google Health Connect."
          : "No se pudo sincronizar con Google Health Connect."),
    };
  } catch (err) {
    return {
      ok: false,
      synced: false,
      message:
        err instanceof Error
          ? err.message
          : "Error al sincronizar con Google Health Connect.",
    };
  }
}

/**
 * Lee peso y % de grasa corporal desde el puente nativo de Google Health Connect.
 */
export async function readBodyMetricsFromHealthConnect(): Promise<{
  ok: boolean;
  metrics: HealthConnectBodyMetric[];
  message: string;
}> {
  const bridge = getNativeBridge();
  if (!bridge?.readBodyMetrics) {
    return {
      ok: false,
      metrics: [],
      message:
        "Puente nativo de Google Health Connect no detectado en este navegador. Puedes importar tu archivo CSV/JSON de Health Connect o báscula inteligente justo abajo.",
    };
  }

  try {
    const metrics = await bridge.readBodyMetrics();
    return {
      ok: true,
      metrics: Array.isArray(metrics) ? metrics : [],
      message: `Leídos ${metrics?.length ?? 0} registros corporales desde Google Health Connect.`,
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
            rec.body_fat_pct ??
            rec.bodyFat ??
            rec.percentage ??
            rec.grasa
        );

        if (weightKg || bodyFatPercent) {
          const prev = byDate.get(dateStr) ?? { date: dateStr, source: "health_connect" };
          byDate.set(dateStr, {
            ...prev,
            ...(weightKg && weightKg >= 25 && weightKg <= 300 ? { weightKg: Math.round(weightKg * 10) / 10 } : {}),
            ...(bodyFatPercent && bodyFatPercent >= 3 && bodyFatPercent <= 70
              ? { bodyFatPercent: Math.round(bodyFatPercent * 10) / 10 }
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
      const prev = byDate.get(dateStr) ?? { date: dateStr, source: "csv_import" };
      byDate.set(dateStr, {
        ...prev,
        ...(weightKg && weightKg >= 25 && weightKg <= 300
          ? { weightKg: Math.round(weightKg * 10) / 10 }
          : {}),
        ...(bodyFatPercent && bodyFatPercent >= 3 && bodyFatPercent <= 70
          ? { bodyFatPercent: Math.round(bodyFatPercent * 10) / 10 }
          : {}),
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}
