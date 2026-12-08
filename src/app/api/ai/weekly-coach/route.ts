import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  callGeminiJson,
  checkRateLimit,
  extractClientIp,
  GEMINI_FAST_MODEL,
  GEMINI_PRIMARY_MODEL,
} from "@/lib/gemini";
import { checkServerAiQuota, recordServerAiUsage } from "@/lib/aiQuota";

export const maxDuration = 60;

const weeklyCoachSchema = z.object({
  daysLogged: z.number().min(0).max(31),
  avgCalories: z.number().min(0),
  targetCalories: z.number().min(1),
  avgProtein: z.number().min(0),
  targetProtein: z.number().min(1),
  avgCarbs: z.number().min(0).default(0),
  targetCarbs: z.number().min(0).optional(),
  avgFat: z.number().min(0).default(0),
  targetFat: z.number().min(0).optional(),
  avgWaterMl: z.number().min(0).optional(),
  targetWaterMl: z.number().min(0).optional(),
  weightStartKg: z.number().positive().optional(),
  weightEndKg: z.number().positive().optional(),
  goal: z.enum(["cut", "maintain", "bulk"]).default("maintain"),
  streakDays: z.number().min(0).optional(),
});

const COACH_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    highlights: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    recommendations: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    focusNextWeek: { type: "STRING" },
  },
  required: ["summary", "highlights", "recommendations", "focusNextWeek"],
};

interface WeeklyCoachResult {
  summary: string;
  highlights: string[];
  recommendations: string[];
  focusNextWeek: string;
}

const GOAL_LABELS: Record<"cut" | "maintain" | "bulk", string> = {
  cut: "definición / pérdida de grasa",
  maintain: "mantenimiento y recomposición",
  bulk: "volumen / ganancia muscular",
};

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
  const rl = checkRateLimit(`ai-coach:${ip}`, 12, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Límite temporal de consultas al Coach IA alcanzado." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = weeklyCoachSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Resumen semanal inválido." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const prompt = [
    "Eres un dietista-nutricionista deportivo en España redactando un informe semanal breve, claro, empático y accionable (sin tecnicismos innecesarios).",
    `Objetivo del usuario: ${GOAL_LABELS[d.goal]}.`,
    `Días registrados: ${d.daysLogged}.`,
    `Calorías medias: ${Math.round(d.avgCalories)} kcal/día (meta: ${Math.round(d.targetCalories)} kcal).`,
    `Proteínas medias: ${Math.round(d.avgProtein)} g/día (meta: ${Math.round(d.targetProtein)} g).`,
    `Carbohidratos medios: ${Math.round(d.avgCarbs)} g/día. Grasas medias: ${Math.round(d.avgFat)} g/día.`,
    d.avgWaterMl !== undefined
      ? `Hidratación media: ${Math.round(d.avgWaterMl)} ml/día (meta: ${Math.round(d.targetWaterMl ?? 2500)} ml).`
      : "",
    d.weightStartKg && d.weightEndKg
      ? `Peso: de ${d.weightStartKg} kg a ${d.weightEndKg} kg.`
      : "",
    d.streakDays !== undefined ? `Racha actual: ${d.streakDays} días.` : "",
    "Devuelve JSON con: `summary` (2-3 frases), `highlights` (2-3 logros concretos), `recommendations` (2-3 mejoras prácticas realistas) y `focusNextWeek` (1 objetivo claro para la próxima semana).",
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const { data, modelUsed } = await callGeminiJson<WeeklyCoachResult>({
      parts: [{ text: prompt }],
      model: GEMINI_PRIMARY_MODEL,
      fallbackModel: GEMINI_FAST_MODEL,
      responseSchema: COACH_RESPONSE_SCHEMA,
      temperature: 0.35,
      timeoutMs: 25000,
    });

    const quota = await recordServerAiUsage({
      userId: quotaCheck.userId,
      actionType: "weekly_coach",
      modelUsed,
      isPro: quotaCheck.isPro,
      previousUsed: quotaCheck.used,
      month: quotaCheck.month,
    });

    return NextResponse.json({
      summary: data.summary,
      highlights: (data.highlights || []).slice(0, 4),
      recommendations: (data.recommendations || []).slice(0, 4),
      focusNextWeek: data.focusNextWeek,
      modelUsed,
      quota,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "No se pudo generar el informe del Coach IA.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
