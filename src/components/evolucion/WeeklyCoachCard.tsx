"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Crown,
  Loader2,
  LogIn,
  Sparkles,
  Target,
} from "lucide-react";
import type { PeriodAnalytics } from "./evolutionUtils";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";
import { fetchWithAuth } from "@/lib/cloudSync";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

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
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const {
    hydrated,
    authHydrated,
    goals,
    profile,
    streak,
    cloudUserEmail,
    cloudUserId,
    subscription,
    remainingAiAnalyses,
    refreshAiQuota,
    loadSampleData,
  } = useNutritionStore();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coachData, setCoachData] = useState<WeeklyCoachResponse | null>(null);

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const hasFreeQuota = isLoggedIn && remainingAiAnalyses > 0;
  const canRunCoach = isProActive || hasFreeQuota;

  async function handleGenerateCoach() {
    setErrorMsg(null);

    if (authReady && !isLoggedIn) {
      setErrorMsg(
        tr(
          "Inicia sesión gratis en 10 segundos para usar tus 5 análisis IA gratis al mes.",
          "Sign in for free in 10 seconds to use your 5 free AI analyses per month."
        )
      );
      return;
    }

    if (!canRunCoach) {
      setErrorMsg(
        tr(
          "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis y después 1,99 €/mes) para análisis ilimitados.",
          "You have used your 5 free AI analyses this month. Activate Nutrievolution PRO (3 months free, then €1.99/mo) for unlimited analyses."
        )
      );
      return;
    }

    if (analytics.loggedDaysCount === 0) {
      setErrorMsg(
        tr(
          "Registra al menos un día de comidas en este periodo para que el Coach IA pueda analizar tu evolución.",
          "Log at least one day of meals in this period so the AI Coach can analyze your progress."
        )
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

      const res = await fetchWithAuth("/api/ai/weekly-coach", {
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
          locale,
        }),
      });

      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        if (res.status === 403) {
          void refreshAiQuota();
        }
        throw new Error(
          String(
            json.error ||
              json.message ||
              tr(
                "No se pudo generar el análisis del Coach IA.",
                "Could not generate the AI Coach analysis."
              )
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
            tr(
              "Buen ritmo de registro durante este periodo. Mantén la constancia en proteínas e hidratación.",
              "Good logging consistency during this period. Keep up your protein and hydration habits."
            )
        ),
        highlights: Array.isArray(payload.highlights)
          ? payload.highlights.map(String).slice(0, 4)
          : [],
        recommendations: Array.isArray(payload.recommendations)
          ? payload.recommendations.map(String).slice(0, 3)
          : [],
        focusNextWeek: String(payload.focusNextWeek || ""),
      });

      void refreshAiQuota();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr(
              "Error al conectar con el Coach Nutricional IA.",
              "Error connecting to the AI Nutrition Coach."
            )
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="weekly-coach-title"
      className="relative overflow-hidden rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#002D1E] via-[#00422B] to-[#005538] text-white shadow-botanical-elevated border border-white/10 flex flex-col gap-5"
    >
      <BotanicalCornerOrnament className="pointer-events-none absolute -top-4 -right-4 w-44 h-44 text-[#D9F2E4]/15" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-[#F59E0B]/15 blur-3xl"
      />

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FDE68A]/20 border border-[#FDE68A]/35 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A]">
                {tr("Coach nutricional IA", "AI Nutrition Coach")}
              </span>
              {isProActive ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDE68A] text-[#002D1E] text-[11px] font-bold">
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  {tr("PRO · Análisis IA ilimitados", "PRO · Unlimited AI analyses")}
                </span>
              ) : cloudUserEmail ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[#E2F2E9] text-[11px] font-semibold font-mono tabular-nums">
                  {remainingAiAnalyses} / 5 {tr("restantes este mes", "left this month")}
                </span>
              ) : null}
            </div>
            <h2
              id="weekly-coach-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-white mt-0.5 leading-tight"
            >
              {tr("Coach Nutricional ", "Weekly Nutrition ")}
              <span className="italic text-[#FDE68A]">
                {tr("Semanal", "Coach")}
              </span>
            </h2>
            <p className="text-sm text-[#D5EAE0]/90 mt-1 max-w-xl">
              {tr(
                "Analiza tus medias de calorías, macros, hidratación y tendencia de peso para darte 3 acciones concretas y realistas.",
                "Analyzes your calorie, macro, hydration, and weight trends to give you 3 concrete, realistic actions."
              )}
            </p>
          </div>
        </div>

        {!authReady ? (
          <div className="min-h-[48px] px-5 py-3 rounded-xl bg-white/10 text-white/85 text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>{tr("Comprobando sesión...", "Checking session...")}</span>
          </div>
        ) : !isLoggedIn ? (
          <Link
            href="/cuenta"
            className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-lg hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 shrink-0"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>
              {tr(
                "Inicia sesión gratis (5 análisis/mes)",
                "Sign in free (5 analyses/mo)"
              )}
            </span>
          </Link>
        ) : !canRunCoach ? (
          <Link
            href="/cuenta"
            className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-lg hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{tr("Activar 3 meses PRO gratis", "Activate 3 free PRO months")}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleGenerateCoach}
            disabled={loading}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{tr("Analizando periodo...", "Analyzing period...")}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>
                  {coachData
                    ? tr("Actualizar informe", "Refresh report")
                    : tr("Generar informe IA", "Generate AI report")}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {authReady && !isLoggedIn ? (
        <p className="relative text-xs sm:text-sm text-[#D5EAE0] glass-dark rounded-2xl px-4 py-3">
          {locale === "en" ? (
            <>
              Sign in for free in 10 seconds to use your{" "}
              <strong className="text-white">5 free AI analyses per month</strong>{" "}
              (shared across Dishes, Weekly Coach, and Body Analysis).
            </>
          ) : (
            <>
              Inicia sesión gratis en 10 segundos para usar tus{" "}
              <strong className="text-white">5 análisis IA gratis al mes</strong>{" "}
              (compartidos entre Platos, Coach semanal y Análisis físico).
            </>
          )}
        </p>
      ) : authReady && !isProActive && remainingAiAnalyses === 0 ? (
        <p className="relative text-xs sm:text-sm text-[#FEF3C7] glass-dark rounded-2xl px-4 py-3">
          {locale === "en" ? (
            <>
              You have used your 5 free AI analyses this month. Upgrade to{" "}
              <strong className="text-[#FDE68A]">
                Nutrievolution PRO (3 months free, then €1.99/mo)
              </strong>{" "}
              for unlimited analyses and cancel anytime.
            </>
          ) : (
            <>
              Has gastado tus 5 análisis IA gratis este mes. Pasa a{" "}
              <strong className="text-[#FDE68A]">
                Nutrievolution PRO (3 meses gratis y después 1,99 €/mes)
              </strong>{" "}
              para análisis ilimitados y cancelación gratuita en cualquier momento.
            </>
          )}
        </p>
      ) : null}

      {errorMsg && (
        <div
          role="alert"
          className="relative glass-dark rounded-2xl px-4 py-3.5 text-xs sm:text-sm text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="w-4 h-4 text-[#FDE68A] shrink-0 mt-0.5"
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
              className="px-3.5 py-1.5 rounded-lg bg-white text-[#002D1E] font-semibold hover:bg-[#E6F4EC] transition-colors cursor-pointer"
            >
              {tr("Cargar datos de ejemplo", "Load sample data")}
            </button>
          )}
        </div>
      )}

      {coachData && (
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-up">
          <div className="lg:col-span-5 glass-light text-on-surface rounded-2xl p-5 flex flex-col gap-3.5">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
              {tr("Diagnóstico del periodo", "Period assessment")}
            </span>
            <p className="font-display text-lg font-medium text-on-surface leading-snug">
              {coachData.summary}
            </p>
            {coachData.highlights.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {coachData.highlights.map((h, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-semibold"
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

          <div className="lg:col-span-7 glass-dark rounded-2xl p-5 flex flex-col gap-3.5">
            <div className="flex items-center gap-2">
              <Compass
                className="w-4 h-4 text-[#FDE68A]"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold text-white">
                {tr("3 acciones prácticas para esta semana", "3 practical actions for this week")}
              </h3>
            </div>
            <ol className="flex flex-col gap-2.5">
              {coachData.recommendations.map((rec, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 bg-white/10 border border-white/10 rounded-xl p-3.5 text-sm text-[#F3FAF6]"
                >
                  <span className="w-7 h-7 rounded-full bg-[#FDE68A] text-[#002D1E] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{rec}</span>
                </li>
              ))}
            </ol>

            {coachData.focusNextWeek && (
              <div className="mt-1 flex items-start gap-2.5 bg-[#F59E0B]/20 border border-[#FDE68A]/30 text-[#FEF3C7] rounded-xl px-4 py-3 text-xs font-medium">
                <Target
                  className="w-4 h-4 text-[#FDE68A] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-bold">{tr("Foco principal: ", "Main focus: ")}</span>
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
