import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  callGeminiJson,
  checkRateLimit,
  extractClientIp,
  GEMINI_FAST_MODEL,
  GEMINI_PRIMARY_MODEL,
  parseImageBase64,
  type GeminiPart,
} from "@/lib/gemini";
import { checkServerAiQuota, recordServerAiUsage } from "@/lib/aiQuota";
import type { AiAnalysisResult, AiDetectedItem } from "@/types/nutrition";

export const maxDuration = 60;

const analyzeDishRequestSchema = z
  .object({
    mode: z
      .enum(["dish", "natural_language", "nutrition_label"])
      .default("dish"),
    text: z.string().max(1500).optional(),
    imageBase64: z.string().max(7_000_000).optional(),
    mimeType: z.string().max(64).optional(),
    mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
    locale: z.enum(["es", "en"]).default("es"),
  })
  .refine((v) => Boolean(v.text?.trim() || v.imageBase64?.trim()), {
    message: "Debes proporcionar una descripción de texto o una fotografía.",
  });

const GEMINI_DISH_SCHEMA = {
  type: "OBJECT",
  properties: {
    dishName: { type: "STRING" },
    summary: { type: "STRING" },
    confidence: { type: "STRING", enum: ["alta", "media", "baja"] },
    estimatedGrams: { type: "INTEGER" },
    kcalPer100g: { type: "NUMBER" },
    proteinPer100g: { type: "NUMBER" },
    carbsPer100g: { type: "NUMBER" },
    fatPer100g: { type: "NUMBER" },
    fiberPer100g: { type: "NUMBER" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          estimatedGrams: { type: "INTEGER" },
          calories: { type: "NUMBER" },
          protein: { type: "NUMBER" },
          carbs: { type: "NUMBER" },
          fat: { type: "NUMBER" },
          fiber: { type: "NUMBER" },
          confidence: { type: "NUMBER" },
        },
        required: [
          "name",
          "estimatedGrams",
          "calories",
          "protein",
          "carbs",
          "fat",
        ],
      },
    },
    healthTips: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: [
    "dishName",
    "summary",
    "confidence",
    "estimatedGrams",
    "kcalPer100g",
    "proteinPer100g",
    "carbsPer100g",
    "fatPer100g",
    "items",
  ],
};

interface RawAiDishPayload {
  dishName: string;
  summary: string;
  confidence: "alta" | "media" | "baja";
  estimatedGrams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g?: number;
  items: AiDetectedItem[];
  healthTips?: string[];
}

function round1(n: number): number {
  return Math.max(0, Math.round(n * 10) / 10);
}

function buildPrompt(
  mode: "dish" | "natural_language" | "nutrition_label",
  text?: string,
  locale: "es" | "en" = "es"
): string {
  const isEn = locale === "en";
  const userDesc = text?.trim()
    ? isEn
      ? `User description: "${text.trim()}".`
      : `Descripción del usuario: "${text.trim()}".`
    : isEn
      ? "Analyze the provided image."
      : "Analiza la imagen proporcionada.";

  if (mode === "natural_language") {
    if (isEn) {
      return [
        "You are an expert registered dietitian (USDA/BEDCA reference). Respond 100% in clear, natural English.",
        userDesc,
        "Break down the user's sentence into each individual food or drink item in `items`, respecting exact quantities, servings, or grams mentioned (e.g., 2 slices of toast, 1 latte, 150g chicken).",
        "For each item compute `estimatedGrams`, `calories`, `protein`, `carbs`, `fat`, `fiber` (totals for that serving) and `confidence` (0 to 1).",
        "Also compute `dishName` (short meal title in English), `summary` (1 clear sentence in English), `estimatedGrams` (sum of grams), average macros per 100g (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`), and 1-2 brief `healthTips` in English.",
      ].join(" ");
    }
    return [
      "Eres un dietista-nutricionista español experto (referencia BEDCA/USDA). Responde 100% en español de España.",
      userDesc,
      "Descompón la frase del usuario en cada alimento o bebida individual en `items`, respetando exactamente las unidades, raciones o gramos mencionados (ej. 2 tostadas, 1 café con leche, 150g pollo).",
      "Para cada ítem calcula `estimatedGrams`, `calories`, `protein`, `carbs`, `fat`, `fiber` (totales de esa porción) y `confidence` (0 a 1).",
      "Calcula también `dishName` (resumen corto de la toma en español), `summary` (1 frase clara), `estimatedGrams` (suma de gramos), y los macros medios por cada 100g del conjunto (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`), más 1-2 `healthTips` breves.",
    ].join(" ");
  }

  if (mode === "nutrition_label") {
    if (isEn) {
      return [
        "You are an expert in reading nutrition facts labels. Respond 100% in clear English.",
        userDesc,
        "Extract exact values per 100g (or 100ml) from the nutrition table (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`).",
        "Identify the product name in `dishName` and serving size in `estimatedGrams` (default 100 if not shown).",
        "Return 1 element in `items` representing one standard serving with macros multiplied by `estimatedGrams / 100`, a clear `summary`, and brief `healthTips` in English.",
      ].join(" ");
    }
    return [
      "Eres un experto en lectura de etiquetas nutricionales en España/UE. Responde 100% en español de España.",
      userDesc,
      "Extrae con exactitud los valores por 100g (o 100ml) que figuran en la tabla nutricional (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`).",
      "Identifica el nombre del producto en `dishName` y el tamaño de ración en `estimatedGrams` (si no aparece, usa 100).",
      "Devuelve 1 elemento en `items` representando una ración estándar con sus macros ya multiplicados por `estimatedGrams / 100`, un `summary` claro y `healthTips` breves.",
    ].join(" ");
  }

  if (isEn) {
    return [
      "You are an expert registered dietitian (USDA/BEDCA reference). Respond 100% in clear, natural English.",
      userDesc,
      "Analyze the full dish (image and/or text). Realistically estimate the total portion weight in grams (`estimatedGrams`), respecting any quantity specified by the user.",
      "Break down visible or mentioned ingredients in `items` (each with `name` in English, `estimatedGrams`, `calories`, `protein`, `carbs`, `fat`, `fiber`, and `confidence` from 0 to 1).",
      "Also calculate average values per 100g (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`), a useful `summary` in English, and 2 practical `healthTips` in English.",
    ].join(" ");
  }

  return [
    "Eres un dietista-nutricionista español experto (referencia BEDCA/USDA). Responde 100% en español de España.",
    userDesc,
    "Analiza el plato completo (imagen y/o texto). Estima con realismo el peso total en gramos (`estimatedGrams`), respetando cualquier cantidad indicada por el usuario.",
    "Desglosa los ingredientes visibles o mencionados en `items` (cada uno con `name` en español, `estimatedGrams`, `calories`, `protein`, `carbs`, `fat`, `fiber` y `confidence` de 0 a 1).",
    "Calcula además los valores medios por 100g del plato (`kcalPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g`), un `summary` útil en español de España y 2 `healthTips` prácticos.",
  ].join(" ");
}

export async function POST(req: NextRequest) {
  const quotaCheck = await checkServerAiQuota(req);
  if (!quotaCheck.allowed) {
    return NextResponse.json(
      {
        error: quotaCheck.error,
        code: quotaCheck.code,
        used: quotaCheck.used,
        limit: quotaCheck.limit,
        remaining: quotaCheck.remaining,
      },
      { status: quotaCheck.status }
    );
  }

  const ip = extractClientIp(req);
  const rl = checkRateLimit(`ai-dish:${ip}`, 25, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Has alcanzado temporalmente el límite de peticiones de IA. Inténtalo de nuevo en unos minutos.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la petición no es un JSON válido." },
      { status: 400 }
    );
  }

  const parsed = analyzeDishRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Parámetros de análisis inválidos.",
      },
      { status: 400 }
    );
  }

  const { mode, text, imageBase64, mimeType, locale } = parsed.data;
  const parts: GeminiPart[] = [{ text: buildPrompt(mode, text, locale) }];

  if (imageBase64?.trim()) {
    const img = parseImageBase64(imageBase64, mimeType);
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.data,
      },
    });
  }

  const primaryModel =
    mode === "natural_language" ? GEMINI_FAST_MODEL : GEMINI_PRIMARY_MODEL;
  const fallbackModel =
    mode === "natural_language" ? GEMINI_PRIMARY_MODEL : GEMINI_FAST_MODEL;
  const timeoutMs = mode === "natural_language" ? 18000 : 22000;

  try {
    const { data, modelUsed } = await callGeminiJson<RawAiDishPayload>({
      parts,
      model: primaryModel,
      fallbackModel,
      responseSchema: GEMINI_DISH_SCHEMA,
      temperature: 0.2,
      timeoutMs,
    });

    const sanitizedItems: AiDetectedItem[] = (data.items || [])
      .filter((it) => it && typeof it.name === "string" && it.name.trim())
      .map((it) => ({
        name: it.name.trim(),
        estimatedGrams: Math.max(1, Math.round(Number(it.estimatedGrams) || 100)),
        calories: Math.max(0, Math.round(Number(it.calories) || 0)),
        protein: round1(Number(it.protein) || 0),
        carbs: round1(Number(it.carbs) || 0),
        fat: round1(Number(it.fat) || 0),
        fiber:
          it.fiber !== undefined ? round1(Number(it.fiber) || 0) : undefined,
        confidence:
          it.confidence !== undefined
            ? Math.min(1, Math.max(0, Number(it.confidence)))
            : 0.85,
      }));

    const itemsGramsSum = sanitizedItems.reduce(
      (acc, it) => acc + it.estimatedGrams,
      0
    );
    const estimatedGrams = Math.max(
      1,
      Math.round(Number(data.estimatedGrams) || itemsGramsSum || 200)
    );

    const totalCalories =
      sanitizedItems.length > 0
        ? Math.round(
            sanitizedItems.reduce((acc, it) => acc + it.calories, 0)
          )
        : Math.round(((Number(data.kcalPer100g) || 0) * estimatedGrams) / 100);

    const totalProtein =
      sanitizedItems.length > 0
        ? round1(sanitizedItems.reduce((acc, it) => acc + it.protein, 0))
        : round1(((Number(data.proteinPer100g) || 0) * estimatedGrams) / 100);

    const totalCarbs =
      sanitizedItems.length > 0
        ? round1(sanitizedItems.reduce((acc, it) => acc + it.carbs, 0))
        : round1(((Number(data.carbsPer100g) || 0) * estimatedGrams) / 100);

    const totalFat =
      sanitizedItems.length > 0
        ? round1(sanitizedItems.reduce((acc, it) => acc + it.fat, 0))
        : round1(((Number(data.fatPer100g) || 0) * estimatedGrams) / 100);

    const totalFiber =
      sanitizedItems.length > 0
        ? round1(sanitizedItems.reduce((acc, it) => acc + (it.fiber ?? 0), 0))
        : round1(((Number(data.fiberPer100g) || 0) * estimatedGrams) / 100);

    const per100g = {
      calories: Math.max(
        0,
        Math.round(
          Number(data.kcalPer100g) || (totalCalories / estimatedGrams) * 100
        )
      ),
      protein: round1(
        Number(data.proteinPer100g) || (totalProtein / estimatedGrams) * 100
      ),
      carbs: round1(
        Number(data.carbsPer100g) || (totalCarbs / estimatedGrams) * 100
      ),
      fat: round1(
        Number(data.fatPer100g) || (totalFat / estimatedGrams) * 100
      ),
      fiber: round1(
        Number(data.fiberPer100g) || (totalFiber / estimatedGrams) * 100
      ),
    };

    const dishName =
      data.dishName?.trim() || text?.trim() || "Plato analizado con IA";

    const result: AiAnalysisResult & {
      name: string;
      estimatedGrams: number;
      per100g: typeof per100g;
      mode: typeof mode;
    } = {
      name: dishName,
      dishName,
      summary:
        data.summary?.trim() ||
        "Estimación nutricional calculada por Nutrievolution IA.",
      confidence: data.confidence || "media",
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      totalFiber,
      items:
        sanitizedItems.length > 0
          ? sanitizedItems
          : [
              {
                name: data.dishName?.trim() || "Plato analizado",
                estimatedGrams,
                calories: totalCalories,
                protein: totalProtein,
                carbs: totalCarbs,
                fat: totalFat,
                fiber: totalFiber,
                confidence: 0.8,
              },
            ],
      healthTips: (data.healthTips || [])
        .filter((t) => typeof t === "string" && t.trim())
        .slice(0, 3),
      modelUsed,
      analyzedAt: new Date().toISOString(),
      estimatedGrams,
      per100g,
      mode,
    };

    const quota = await recordServerAiUsage({
      userId: quotaCheck.userId,
      actionType: mode === "nutrition_label" ? "label_scan" : "analyze_dish",
      modelUsed,
      isPro: quotaCheck.isPro,
      previousUsed: quotaCheck.used,
      month: quotaCheck.month,
    });

    return NextResponse.json({ ...result, quota }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "No se pudo completar el análisis con IA.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
