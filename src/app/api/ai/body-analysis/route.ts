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
import type { BodyAnalysisResult } from "@/types/nutrition";

export const maxDuration = 60;

const bodyAnalysisSchema = z.object({
  beforeImageBase64: z.string().max(7_000_000).optional(),
  afterImageBase64: z
    .string()
    .min(30, "Necesitamos al menos la foto actual para realizar el análisis.")
    .max(7_000_000),
  beforeDate: z.string().max(32).optional(),
  afterDate: z.string().max(32).optional(),
  beforeWeightKg: z.number().positive().nullable().optional(),
  afterWeightKg: z.number().positive().nullable().optional(),
  beforeBodyFatPct: z.number().positive().nullable().optional(),
  afterBodyFatPct: z.number().positive().nullable().optional(),
  goal: z.string().max(80).optional(),
  locale: z.enum(["es", "en"]).default("es"),
});

const BODY_ANALYSIS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    overallSummary: { type: "STRING" },
    physiqueProgress: { type: "STRING" },
    musculatureAnalysis: { type: "STRING" },
    healthObservations: { type: "STRING" },
    trainingPriorities: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          muscleGroup: { type: "STRING" },
          reason: { type: "STRING" },
          recommendedExercises: {
            type: "ARRAY",
            items: { type: "STRING" },
          },
          weeklyFocus: { type: "STRING" },
        },
        required: [
          "muscleGroup",
          "reason",
          "recommendedExercises",
          "weeklyFocus",
        ],
      },
    },
    nextSteps: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    disclaimer: { type: "STRING" },
  },
  required: [
    "overallSummary",
    "physiqueProgress",
    "musculatureAnalysis",
    "healthObservations",
    "trainingPriorities",
    "nextSteps",
    "disclaimer",
  ],
};

type RawBodyAnalysis = Omit<BodyAnalysisResult, "modelUsed">;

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
  const rl = checkRateLimit(`ai-body:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Has alcanzado temporalmente el límite de análisis corporales. Inténtalo de nuevo en unos minutos.",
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
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = bodyAnalysisSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Parámetros de análisis físico inválidos.",
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const isEn = d.locale === "en";
  const hasBefore = Boolean(d.beforeImageBase64?.trim());

  const contextLines = isEn
    ? [
        "You are a certified personal trainer and body composition/biomechanics specialist.",
        "Analyze the provided physique progress photos with technical rigor and a respectful, constructive, motivating tone. Respond 100% in natural English.",
        hasBefore
          ? `Image 1 = BEFORE photo (${d.beforeDate || "earlier date"}${
              d.beforeWeightKg ? `, ${d.beforeWeightKg} kg` : ""
            }${d.beforeBodyFatPct ? `, ${d.beforeBodyFatPct}% body fat` : ""}). Image 2 = AFTER / CURRENT photo (${
              d.afterDate || "current"
            }${d.afterWeightKg ? `, ${d.afterWeightKg} kg` : ""}${
              d.afterBodyFatPct ? `, ${d.afterBodyFatPct}% body fat` : ""
            }).`
          : `Single image = CURRENT photo (${d.afterDate || "current"}${
              d.afterWeightKg ? `, ${d.afterWeightKg} kg` : ""
            }${d.afterBodyFatPct ? `, ${d.afterBodyFatPct}% body fat` : ""}).`,
        d.goal ? `User goal: ${d.goal}.` : "",
        "Strict instructions (ALL text in English):",
        "1. `overallSummary`: clear 2-3 sentence summary of physical progress and overall appearance.",
        "2. `physiqueProgress`: observable changes in physique, body composition, waist/shoulders, and posture (or baseline if only 1 photo).",
        "3. `musculatureAnalysis`: assessment of muscular development, symmetry, and visible proportions.",
        "4. `healthObservations`: general wellness, posture, and composition notes (do not diagnose medical conditions).",
        "5. `trainingPriorities`: 3 to 4 specific muscle groups to train more or improve based on the latest photo, each with `muscleGroup`, clear `reason`, `recommendedExercises` (2-3 concrete exercises), and `weeklyFocus` (guideline frequency/sets).",
        "6. `nextSteps`: exactly 3 practical, actionable tips for the coming weeks.",
        "7. `disclaimer`: brief note stating this is AI visual fitness guidance and does not replace medical advice.",
      ]
        .filter(Boolean)
        .join("\n")
    : [
        "Eres un entrenador personal certificado y especialista en composición corporal y biomecánica en España.",
        "Analiza con rigor técnico, tono respetuoso, constructivo y motivador (español de España, sin tecnicismos innecesarios) las fotografías de progreso físico proporcionadas.",
        hasBefore
          ? `Imagen 1 = Foto ANTES (${d.beforeDate || "fecha anterior"}${
              d.beforeWeightKg ? `, ${d.beforeWeightKg} kg` : ""
            }${d.beforeBodyFatPct ? `, ${d.beforeBodyFatPct}% grasa` : ""}). Imagen 2 = Foto DESPUÉS / ACTUAL (${
              d.afterDate || "actual"
            }${d.afterWeightKg ? `, ${d.afterWeightKg} kg` : ""}${
              d.afterBodyFatPct ? `, ${d.afterBodyFatPct}% grasa` : ""
            }).`
          : `Imagen única = Foto ACTUAL (${d.afterDate || "actual"}${
              d.afterWeightKg ? `, ${d.afterWeightKg} kg` : ""
            }${d.afterBodyFatPct ? `, ${d.afterBodyFatPct}% grasa` : ""}).`,
        d.goal ? `Objetivo del usuario: ${d.goal}.` : "",
        "Instrucciones estrictas:",
        "1. `overallSummary`: resumen claro en 2-3 frases del avance físico y estado general aparente.",
        "2. `physiqueProgress`: evolución observable de fisionomía, composición corporal, cintura/hombros y postura (o punto de partida si solo hay 1 foto).",
        "3. `musculatureAnalysis`: valoración del desarrollo muscular, simetría y proporciones visibles.",
        "4. `healthObservations`: observaciones generales de bienestar, postura y composición (sin diagnosticar patologías médicas).",
        "5. `trainingPriorities`: 3 a 4 grupos musculares concretos que conviene entrenar más o mejorar según la foto más actual, cada uno con `muscleGroup`, `reason` clara, `recommendedExercises` (2-3 ejercicios concretos) y `weeklyFocus` (frecuencia/series orientativas).",
        "6. `nextSteps`: exactamente 3 consejos prácticos y accionables para las próximas semanas.",
        "7. `disclaimer`: aviso breve indicando que es una orientación visual deportiva y no sustituye una valoración médica.",
      ]
        .filter(Boolean)
        .join("\n");

  const parts: GeminiPart[] = [{ text: contextLines }];

  if (hasBefore && d.beforeImageBase64) {
    const beforeImg = parseImageBase64(d.beforeImageBase64);
    parts.push({
      inline_data: {
        mime_type: beforeImg.mimeType,
        data: beforeImg.data,
      },
    });
  }

  const afterImg = parseImageBase64(d.afterImageBase64);
  parts.push({
    inline_data: {
      mime_type: afterImg.mimeType,
      data: afterImg.data,
    },
  });

  try {
    const { data, modelUsed } = await callGeminiJson<RawBodyAnalysis>({
      parts,
      model: GEMINI_PRIMARY_MODEL,
      fallbackModel: GEMINI_FAST_MODEL,
      responseSchema: BODY_ANALYSIS_RESPONSE_SCHEMA,
      temperature: 0.35,
      timeoutMs: 35000,
    });

    const result: BodyAnalysisResult = {
      overallSummary:
        data.overallSummary?.trim() ||
        "Buena base de progreso. Mantén la constancia en entrenamiento y nutrición.",
      physiqueProgress:
        data.physiqueProgress?.trim() ||
        "Se aprecia una evolución coherente con tu registro reciente.",
      musculatureAnalysis:
        data.musculatureAnalysis?.trim() ||
        "Desarrollo equilibrado con margen de mejora en grupos prioritarios.",
      healthObservations:
        data.healthObservations?.trim() ||
        "Composición general saludable; cuida la postura, el descanso y la hidratación.",
      trainingPriorities: (data.trainingPriorities || [])
        .filter((p) => p && p.muscleGroup)
        .slice(0, 4)
        .map((p) => ({
          muscleGroup: p.muscleGroup.trim(),
          reason: p.reason?.trim() || "",
          recommendedExercises: (p.recommendedExercises || [])
            .filter((e) => typeof e === "string" && e.trim())
            .slice(0, 4),
          weeklyFocus: p.weeklyFocus?.trim() || "2 sesiones/semana · 8-12 series",
        })),
      nextSteps: (data.nextSteps || [])
        .filter((s) => typeof s === "string" && s.trim())
        .slice(0, 3),
      disclaimer:
        data.disclaimer?.trim() ||
        "Este análisis es una orientación deportiva y visual generada por IA. No constituye un diagnóstico médico ni sustituye el criterio de un profesional sanitario.",
      modelUsed,
    };

    const quota = await recordServerAiUsage({
      userId: quotaCheck.userId,
      actionType: "label_scan",
      modelUsed,
      isPro: quotaCheck.isPro,
      previousUsed: quotaCheck.used,
      month: quotaCheck.month,
    });

    return NextResponse.json({ ...result, quota }, { status: 200 });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo completar el análisis físico con IA.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
