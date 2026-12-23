import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  callGeminiText,
  checkRateLimit,
  extractClientIp,
  GEMINI_FAST_MODEL,
  GEMINI_PRIMARY_MODEL,
} from "@/lib/gemini";

export const maxDuration = 60;

const storyPhraseSchema = z.object({
  calories: z.number().min(0).default(0),
  targetCalories: z.number().min(1).default(2100),
  protein: z.number().min(0).default(0),
  targetProtein: z.number().min(1).default(150),
  carbs: z.number().min(0).optional(),
  fat: z.number().min(0).optional(),
  weightKg: z.number().positive().optional(),
  bodyFatPercent: z.number().positive().optional(),
  streakDays: z.number().min(0).optional(),
  date: z.string().max(32).optional(),
  locale: z.enum(["es", "en"]).default("es"),
});

const FALLBACK_PHRASE_ES =
  "Constancia diaria, resultados reales. ¡Seguimos sumando!";
const FALLBACK_PHRASE_EN =
  "Daily consistency, real results. Keep building!";

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req);
  const rl = checkRateLimit(`ai-story:${ip}`, 30, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { phrase: FALLBACK_PHRASE_ES, modelUsed: "fallback" },
      { status: 200 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "JSON inválido." },
      { status: 400 }
    );
  }

  const parsed = storyPhraseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos del día inválidos." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const isEn = d.locale === "en";
  const fallbackPhrase = isEn ? FALLBACK_PHRASE_EN : FALLBACK_PHRASE_ES;

  const prompt = isEn
    ? [
        "You are a sports nutritionist and performance coach.",
        `Today's stats: ${Math.round(d.calories)}/${Math.round(d.targetCalories)} kcal, ${Math.round(d.protein)}/${Math.round(d.targetProtein)}g protein`,
        d.weightKg ? `, weight ${d.weightKg} kg` : "",
        d.bodyFatPercent ? `, body fat ${d.bodyFatPercent}%` : "",
        d.streakDays ? `, ${d.streakDays}-day streak` : "",
        ".",
        "Write ONE motivating, energetic, clean phrase in natural English of AT MOST 10 words for a 9:16 Stories card. No quotes, no hashtags.",
      ].join("")
    : [
        "Eres un entrenador y nutricionista deportivo en España.",
        `Datos del día: ${Math.round(d.calories)}/${Math.round(d.targetCalories)} kcal, ${Math.round(d.protein)}/${Math.round(d.targetProtein)}g proteína`,
        d.weightKg ? `, peso ${d.weightKg} kg` : "",
        d.bodyFatPercent ? `, grasa ${d.bodyFatPercent}%` : "",
        d.streakDays ? `, racha ${d.streakDays} días` : "",
        ".",
        "Escribe UNA frase motivadora, elegante y enérgica en español de España de MÁXIMO 10 palabras para una tarjeta vertical Stories 9:16. Sin comillas ni hashtags.",
      ].join("");

  try {
    const { data, modelUsed } = await callGeminiText({
      parts: [{ text: prompt }],
      model: GEMINI_FAST_MODEL,
      fallbackModel: GEMINI_PRIMARY_MODEL,
      temperature: 0.7,
      timeoutMs: 12000,
    });

    const cleanPhrase = data
      .replace(/^["'«»]+|["'«»]+$/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 110);

    return NextResponse.json({
      phrase: cleanPhrase || fallbackPhrase,
      modelUsed,
    });
  } catch {
    return NextResponse.json({
      phrase: fallbackPhrase,
      modelUsed: "fallback",
    });
  }
}
