"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import type { PeriodAnalytics } from "./evolutionUtils";
import { useNutritionStore } from "@/lib/store";

interface WeeklyCoachResponse {
  summary: string;
  highlights: string[];
  recommendations: string[];
  focusNextWeek: string;
}

interface WeeklyCoachCardProps {
  analytics: PeriodAnalytics;
}

export default function WeeklyCoachCard({ analytics }: WeeklyCoachCardProps) {
  const { goals, profile, streak, loadSampleData } = useNutritionStore();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coachData, setCoachData] = useState<WeeklyCoachResponse | null>(null);

  async function handleGenerateCoach() {
    setErrorMsg(null);

    if (analytics.loggedDaysCount === 0) {
      setErrorMsg(
        "Registra al menos un día de comidas en este periodo para que el Coach IA pueda analizar tu evolución."
      );
      return;
    }

    setLoading(true);
    try {
      const daysWithWater = analytics.daysInRange.filter((d) => d.waterMl > 0);
      const avgWaterMl =
        daysWithWater.length > 0
          ? Math.round(
              daysWithWater.reduce((sum, d) => sum + d.waterMl, 0) /
                daysWithWater.length
            )
          : undefined;

      const weightPoints = analytics.daysInRange.filter(
        (d) => typeof d.weightKg === "number" && d.weightKg > 0
      );
      const weightStartKg =
        weightPoints.length > 0 ? weightPoints[0].weightKg : undefined;
      const weightEndKg =
        weightPoints.length > 0
          ? weightPoints[weightPoints.length - 1].weightKg
          : undefined;

      const res = await fetch("/api/ai/weekly-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daysLogged: Math.max(0, Math.min(31, analytics.loggedDaysCount)),
          avgCalories: Math.max(0, analytics.avgCalories),
          targetCalories: Math.max(1, goals.calories || 2000),
          avgProtein: Math.max(0, analytics.avgProtein),
          targetProtein: Math.max(1, goals.proteinGrams || 120),
          avgCarbs: Math.max(0, analytics.avgCarbs),
          targetCarbs: Math.max(0, goals.carbsGrams || 0),
          avgFat: Math.max(0, analytics.avgFat),
          targetFat: Math.max(0, goals.fatGrams || 0),
          avgWaterMl,
          targetWaterMl: goals.waterMl > 0 ? goals.waterMl : undefined,
          weightStartKg,
          weightEndKg,
          goal: profile.goal,
          streakDays: Math.max(0, streak.currentStreak),
        }),
      });

      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(
          String(
            json.error ||
              json.message ||
              "No se pudo generar el análisis del Coach IA."
          )
        );
      }

      const payload =
        (json.result as Record<string, unknown>) ||
        (json.data as Record<string, unknown>) ||
        json;

      setCoachData({
        summary: String(
          payload.summary ||
            "Buen ritmo de registro durante este periodo. Mantén la constancia en proteínas e hidratación."
        ),
        highlights: Array.isArray(payload.highlights)
          ? payload.highlights.map(String).slice(0, 4)
          : [],
        recommendations: Array.isArray(payload.recommendations)
          ? payload.recommendations.map(String).slice(0, 3)
          : [],
        focusNextWeek: String(payload.focusNextWeek || ""),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Error al conectar con el Coach Nutricional IA."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="weekly-coach-title"
      className="bg-primary-soft/55 rounded-3xl p-6 border border-primary/20 shadow-botanical flex flex-col gap-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-primary">
              Inteligencia nutricional personalizada
            </span>
            <h2
              id="weekly-coach-title"
              className="font-display text-xl font-bold text-on-surface"
            >
              Coach Nutricional Semanal IA
            </h2>
            <p className="text-sm text-on-surface-variant mt-0.5">
              Analiza tus medias de calorías, macros y tendencia de peso para
              darte 3 acciones prácticas.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateCoach}
          disabled={loading}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Analizando periodo...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {coachData ? "Actualizar análisis" : "Generar informe IA"}
              </span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-3 text-xs text-on-surface flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="w-4 h-4 text-accent shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
          {analytics.loggedDaysCount === 0 && (
            <button
              type="button"
              onClick={() => {
                loadSampleData();
                setErrorMsg(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-primary-soft text-on-primary-soft font-semibold hover:bg-secondary-container transition-colors cursor-pointer"
            >
              Cargar datos de ejemplo
            </button>
          )}
        </div>
      )}

      {coachData && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-up">
          {/* Resumen + Highlights */}
          <div className="lg:col-span-5 bg-surface-lowest rounded-2xl p-5 border border-outline-variant/60 flex flex-col gap-3">
            <h3 className="font-display text-sm font-bold text-primary uppercase tracking-wide">
              Diagnóstico del periodo
            </h3>
            <p className="text-sm text-on-surface leading-relaxed">
              {coachData.summary}
            </p>
            {coachData.highlights.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {coachData.highlights.map((h, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium"
                  >
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-primary shrink-0"
                      aria-hidden="true"
                    />
                    <span>{h}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 3 acciones prácticas + foco */}
          <div className="lg:col-span-7 bg-surface-lowest rounded-2xl p-5 border border-outline-variant/60 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-on-surface uppercase tracking-wide">
                3 acciones prácticas para esta semana
              </h3>
            </div>
            <ol className="flex flex-col gap-2.5">
              {coachData.recommendations.map((rec, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 bg-surface-low rounded-xl p-3 text-sm text-on-surface"
                >
                  <span className="w-6 h-6 rounded-full bg-primary text-on-primary font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{rec}</span>
                </li>
              ))}
            </ol>

            {coachData.focusNextWeek && (
              <div className="mt-1 flex items-start gap-2.5 bg-accent-container/70 text-on-accent-container rounded-xl px-3.5 py-2.5 text-xs font-medium">
                <Target
                  className="w-4 h-4 text-accent shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-bold">Foco principal: </span>
                  <span>{coachData.focusNextWeek}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
