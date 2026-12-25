import type {
  AiAnalysisResult,
  AiDetectedItem,
  MealType,
} from "@/types/nutrition";
import { fetchWithAuth } from "@/lib/cloudSync";

export interface ParsedNaturalLanguageItem {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

interface RawAnalyzeSource extends Partial<AiAnalysisResult> {
  name?: string;
  estimatedGrams?: number;
  per100g?: {
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    fiber?: number;
  };
}

interface RawAnalyzeResponse extends RawAnalyzeSource {
  result?: RawAnalyzeSource;
  analysis?: RawAnalyzeSource;
  error?: string;
  code?: string;
}

function round1(n: number): number {
  return Math.max(0, Math.round(n * 10) / 10);
}

/**
 * Extrae todos los alimentos de la respuesta de POST /api/ai/analyze-dish,
 * soportando tanto el objeto directo (`items`, `dishName`, `per100g`) como
 * posibles envoltorios (`result` / `analysis`).
 */
export function extractAiItemsFromResponse(
  raw: unknown,
  fallbackLabel: string
): { items: ParsedNaturalLanguageItem[]; totalCalories: number } {
  const payload = (raw ?? {}) as RawAnalyzeResponse;
  const source: RawAnalyzeSource = payload.result ?? payload.analysis ?? payload;

  const detected: AiDetectedItem[] = Array.isArray(source.items)
    ? source.items
    : [];

  if (detected.length > 0) {
    const parsed: ParsedNaturalLanguageItem[] = detected.map((item) => ({
      name: String(item.name || fallbackLabel).trim(),
      grams: Math.max(1, Math.round(Number(item.estimatedGrams) || 100)),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      protein: round1(Number(item.protein) || 0),
      carbs: round1(Number(item.carbs) || 0),
      fat: round1(Number(item.fat) || 0),
      fiber:
        item.fiber !== undefined ? round1(Number(item.fiber) || 0) : undefined,
    }));
    const totalCalories = parsed.reduce((sum, i) => sum + i.calories, 0);
    return { items: parsed, totalCalories };
  }

  // Fallback al resultado principal (dishName/name + estimatedGrams + per100g o totales)
  const grams = Math.max(
    1,
    Math.round(Number(source.estimatedGrams ?? payload.estimatedGrams) || 200)
  );
  const per100 = source.per100g ?? payload.per100g;
  const factor = grams / 100;

  const calories = Math.max(
    0,
    Math.round(
      Number(source.totalCalories) ||
        (per100?.calories ? Number(per100.calories) * factor : 0)
    )
  );
  const protein = round1(
    Number(source.totalProtein) ||
      (per100?.protein ? Number(per100.protein) * factor : 0)
  );
  const carbs = round1(
    Number(source.totalCarbs) ||
      (per100?.carbs ? Number(per100.carbs) * factor : 0)
  );
  const fat = round1(
    Number(source.totalFat) ||
      (per100?.fat ? Number(per100.fat) * factor : 0)
  );

  const label =
    String(source.dishName || payload.name || fallbackLabel).trim() ||
    "Comida analizada con IA";

  if (calories === 0 && protein === 0 && carbs === 0 && fat === 0) {
    return { items: [], totalCalories: 0 };
  }

  return {
    items: [{ name: label, grams, calories, protein, carbs, fat }],
    totalCalories: calories,
  };
}

/**
 * Envía una frase en lenguaje natural a POST /api/ai/analyze-dish con el token de Supabase
 * y devuelve los alimentos parseados o un mensaje claro en español si falta sesión (401)
 * o se agotó la cuota mensual gratuita (403).
 */
export async function analyzeNaturalLanguageMeal(
  text: string,
  mealType?: MealType,
  locale: "es" | "en" = "es"
): Promise<{
  ok: boolean;
  items: ParsedNaturalLanguageItem[];
  totalCalories: number;
  error?: string;
  code?: string;
}> {
  const cleanText = text.trim();
  if (!cleanText) {
    return {
      ok: false,
      items: [],
      totalCalories: 0,
      error:
        locale === "en"
          ? "Type what you ate first."
          : "Escribe primero qué has comido.",
    };
  }

  try {
    const res = await fetchWithAuth("/api/ai/analyze-dish", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        mode: "natural_language",
        text: cleanText,
        locale,
        ...(mealType ? { mealType } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as RawAnalyzeResponse;

    if (res.status === 401) {
      return {
        ok: false,
        items: [],
        totalCalories: 0,
        code: data.code || "AUTH_REQUIRED",
        error:
          data.error ||
          "Inicia sesión (cuenta gratis en 10 segundos) para usar tus 5 análisis IA gratis al mes.",
      };
    }

    if (res.status === 403) {
      return {
        ok: false,
        items: [],
        totalCalories: 0,
        code: data.code || "QUOTA_EXCEEDED",
        error:
          data.error ||
          "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis a 0 € sin tarjeta; luego 2,99 €/mes) para análisis ilimitados.",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        items: [],
        totalCalories: 0,
        error: data.error || "No pudimos analizar esa comida ahora mismo.",
      };
    }

    const extracted = extractAiItemsFromResponse(data, cleanText);
    if (extracted.items.length === 0) {
      return {
        ok: false,
        items: [],
        totalCalories: 0,
        error: "No se detectaron alimentos válidos en la descripción.",
      };
    }

    return {
      ok: true,
      items: extracted.items,
      totalCalories: extracted.totalCalories,
    };
  } catch {
    return {
      ok: false,
      items: [],
      totalCalories: 0,
      error: "Error de conexión al analizar la comida. Inténtalo de nuevo.",
    };
  }
}
