"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Columns2,
  Crown,
  Dumbbell,
  HeartPulse,
  Loader2,
  Lock,
  LogIn,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";
import { fetchWithAuth } from "@/lib/cloudSync";
import { formatSpanishDateFull } from "./evolutionUtils";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

interface TrainingPriority {
  muscleGroup: string;
  reason: string;
  recommendedExercises: string[];
  weeklyFocus: string;
}

interface BodyAnalysisReport {
  overallSummary: string;
  physiqueProgress: string;
  musculatureAnalysis: string;
  healthObservations: string;
  trainingPriorities: TrainingPriority[];
  nextSteps: string[];
  disclaimer: string;
  modelUsed?: string;
}

function daysBetween(dateA: string, dateB: string): number {
  const tA = new Date(`${dateA}T12:00:00Z`).getTime();
  const tB = new Date(`${dateB}T12:00:00Z`).getTime();
  return Math.round(Math.abs(tB - tA) / 86400000);
}

function stripDataUrlPrefix(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(",");
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

export default function BeforeAfterComparator() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const {
    hydrated,
    authHydrated,
    progressPhotos,
    cloudUserEmail,
    cloudUserId,
    subscription,
    profile,
    remainingAiAnalyses,
    refreshAiQuota,
  } = useNutritionStore();

  const sortedPhotos = useMemo(() => {
    return progressPhotos
      .filter((p) => Boolean(p.imageDataUrl && p.imageDataUrl.trim()))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.createdAt.localeCompare(b.createdAt)
      );
  }, [progressPhotos]);

  const [beforeId, setBeforeId] = useState<string>("");
  const [afterId, setAfterId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"side" | "slider">("side");
  const [sliderPos, setSliderPos] = useState<number>(50);

  // Estado para Análisis Físico Corporal con IA (PRO)
  const [analyzingBody, setAnalyzingBody] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [report, setReport] = useState<BodyAnalysisReport | null>(null);

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const canRunBodyAi =
    isProActive || (isLoggedIn && remainingAiAnalyses > 0);

  const effectiveBefore = useMemo(() => {
    if (sortedPhotos.length < 2) return null;
    return sortedPhotos.find((p) => p.id === beforeId) ?? sortedPhotos[0];
  }, [sortedPhotos, beforeId]);

  const effectiveAfter = useMemo(() => {
    if (sortedPhotos.length === 0) return null;
    if (sortedPhotos.length === 1) return sortedPhotos[0];
    return (
      sortedPhotos.find((p) => p.id === afterId) ??
      sortedPhotos[sortedPhotos.length - 1]
    );
  }, [sortedPhotos, afterId]);

  async function handleRunBodyAnalysis() {
    if (!effectiveAfter) return;
    setAnalysisError(null);
    setAnalyzingBody(true);

    try {
      const hasDistinctBefore =
        Boolean(effectiveBefore) && effectiveBefore!.id !== effectiveAfter.id;

      const payload = {
        beforeImageBase64: hasDistinctBefore
          ? stripDataUrlPrefix(effectiveBefore!.imageDataUrl)
          : undefined,
        afterImageBase64: stripDataUrlPrefix(effectiveAfter.imageDataUrl),
        beforeDate: hasDistinctBefore ? effectiveBefore!.date : undefined,
        afterDate: effectiveAfter.date,
        beforeWeightKg: hasDistinctBefore
          ? (effectiveBefore!.weightKg ?? null)
          : null,
        afterWeightKg: effectiveAfter.weightKg ?? profile.weightKg ?? null,
        beforeBodyFatPct: hasDistinctBefore
          ? (effectiveBefore!.bodyFatPercent ?? null)
          : null,
        afterBodyFatPct: effectiveAfter.bodyFatPercent ?? null,
        goal: profile.goal,
        locale,
      };

      const res = await fetchWithAuth("/api/ai/body-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as Partial<BodyAnalysisReport> & {
        error?: string;
      };

      if (!res.ok) {
        if (res.status === 403) {
          void refreshAiQuota();
        }
        throw new Error(
          json.error ||
            tr(
              "No se pudo completar el análisis físico con IA.",
              "Could not complete the AI body analysis."
            )
        );
      }

      setReport({
        overallSummary: String(json.overallSummary || ""),
        physiqueProgress: String(json.physiqueProgress || ""),
        musculatureAnalysis: String(json.musculatureAnalysis || ""),
        healthObservations: String(json.healthObservations || ""),
        trainingPriorities: Array.isArray(json.trainingPriorities)
          ? json.trainingPriorities
          : [],
        nextSteps: Array.isArray(json.nextSteps) ? json.nextSteps : [],
        disclaimer: String(
          json.disclaimer ||
            tr(
              "Orientación deportiva y visual generada por IA; no sustituye valoración médica ni fisioterapéutica.",
              "Visual and fitness guidance generated by AI; it does not replace medical or physical therapy advice."
            )
        ),
        modelUsed: json.modelUsed,
      });

      void refreshAiQuota();
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : tr(
              "Error de conexión con el analizador físico IA.",
              "Connection error with the AI body analyzer."
            )
      );
    } finally {
      setAnalyzingBody(false);
    }
  }

  const hasComparatorPair =
    sortedPhotos.length >= 2 && Boolean(effectiveBefore) && Boolean(effectiveAfter);

  const deltaDays = hasComparatorPair
    ? daysBetween(effectiveBefore!.date, effectiveAfter!.date)
    : 0;
  const weightDelta =
    hasComparatorPair &&
    typeof effectiveBefore!.weightKg === "number" &&
    typeof effectiveAfter!.weightKg === "number"
      ? Math.round(
          (effectiveAfter!.weightKg - effectiveBefore!.weightKg) * 10
        ) / 10
      : null;
  const fatDelta =
    hasComparatorPair &&
    typeof effectiveBefore!.bodyFatPercent === "number" &&
    typeof effectiveAfter!.bodyFatPercent === "number"
      ? Math.round(
          (effectiveAfter!.bodyFatPercent - effectiveBefore!.bodyFatPercent) *
            10
        ) / 10
      : null;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Comparador Visual Antes / Después */}
      <section
        aria-labelledby="comparator-heading"
        className="bg-surface-lowest rounded-3xl p-5 sm:p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1
              id="comparator-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-on-surface"
            >
              {tr("Comparador visual ", "Visual comparator ")}
              <span className="italic text-primary">
                {tr("Antes / Después", "Before / After")}
              </span>
            </h1>
            <p className="text-sm text-on-surface-variant mt-0.5">
              {tr(
                "Compara tus fotos de progreso corporal lado a lado o con deslizador interactivo.",
                "Compare your body progress photos side by side or with an interactive slider."
              )}
            </p>
          </div>

          {hasComparatorPair ? (
            <div className="inline-flex items-center gap-1 bg-surface-container rounded-full p-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode("side")}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === "side"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tr("Lado a lado", "Side by side")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("slider")}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === "slider"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tr("Deslizador", "Slider")}</span>
              </button>
            </div>
          ) : (
            <span className="px-3 py-1 rounded-full bg-surface-low text-on-surface-variant text-xs font-semibold shrink-0 font-mono tabular-nums self-start">
              {sortedPhotos.length} / 2 {tr("fotos", "photos")}
            </span>
          )}
        </div>

        {!hasComparatorPair ? (
          <div className="rounded-2xl bg-surface-low/80 border border-dashed border-outline-variant p-6 sm:p-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
              <Camera className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              {sortedPhotos.length === 0
                ? tr(
                    "Aún no has guardado fotos de progreso",
                    "You haven't saved any progress photos yet"
                  )
                : tr(
                    "Ya tienes 1 foto · Te falta 1 más para comparar Antes / Después",
                    "You have 1 photo · Add 1 more to compare Before / After"
                  )}
            </h2>
            <p className="text-sm text-on-surface-variant max-w-md">
              {sortedPhotos.length === 0
                ? tr(
                    "Tus fotos se guardan en privado en tu dispositivo. Sube fotos desde Registro corporal en Evolución para activar el comparador y el análisis físico IA.",
                    "Your photos stay private on your device. Upload photos from Body Log in Progress to unlock the comparator and AI body analysis."
                  )
                : tr(
                    "Ya puedes analizar tu foto actual con el Análisis Físico IA abajo, o añadir una segunda foto para ver la comparativa Antes / Después.",
                    "You can already analyze your current photo with AI Body Analysis below, or add a second photo to view the Before / After comparison."
                  )}
            </p>
            <Link
              href="/evolucion"
              className="mt-1 min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm sm:text-base font-semibold hover:bg-primary-container transition-all duration-150"
            >
              <span>
                {tr(
                  "Subir foto en Registro corporal",
                  "Upload photo in Body log"
                )}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {/* Selectores de fechas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs sm:text-sm font-semibold text-on-surface-variant">
                  {tr("Foto Antes", "Before photo")}
                </span>
                <select
                  value={effectiveBefore!.id}
                  onChange={(e) => setBeforeId(e.target.value)}
                  className="min-h-[46px] rounded-xl bg-white border-2 border-[#005036]/25 px-3.5 py-2 text-sm sm:text-base text-on-surface focus:border-primary focus:outline-none"
                >
                  {sortedPhotos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatSpanishDateFull(p.date, locale)}
                      {typeof p.weightKg === "number" ? ` · ${p.weightKg} kg` : ""}
                      {typeof p.bodyFatPercent === "number"
                        ? ` · ${p.bodyFatPercent}%`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs sm:text-sm font-semibold text-on-surface-variant">
                  {tr("Foto Después (más actual)", "After photo (most recent)")}
                </span>
                <select
                  value={effectiveAfter!.id}
                  onChange={(e) => setAfterId(e.target.value)}
                  className="min-h-[46px] rounded-xl bg-white border-2 border-[#005036]/25 px-3.5 py-2 text-sm sm:text-base text-on-surface focus:border-primary focus:outline-none"
                >
                  {sortedPhotos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatSpanishDateFull(p.date, locale)}
                      {typeof p.weightKg === "number" ? ` · ${p.weightKg} kg` : ""}
                      {typeof p.bodyFatPercent === "number"
                        ? ` · ${p.bodyFatPercent}%`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Resumen de deltas */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1.5 rounded-full bg-surface-low text-on-surface text-xs sm:text-sm font-semibold font-mono tabular-nums">
                {deltaDays}{" "}
                {deltaDays === 1
                  ? tr("día de diferencia", "day apart")
                  : tr("días de diferencia", "days apart")}
              </span>
              {weightDelta !== null && (
                <span className="px-3 py-1.5 rounded-full bg-primary-soft text-on-primary-soft text-xs sm:text-sm font-semibold font-mono tabular-nums">
                  {tr("Peso:", "Weight:")}{" "}
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                </span>
              )}
              {fatDelta !== null && (
                <span className="px-3 py-1.5 rounded-full bg-tertiary-container text-on-tertiary-container text-xs sm:text-sm font-semibold font-mono tabular-nums">
                  {tr("Grasa:", "Body fat:")}{" "}
                  {fatDelta > 0 ? `+${fatDelta}` : fatDelta}%
                </span>
              )}
            </div>

            {/* Visualización */}
            {viewMode === "side" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl overflow-hidden border border-outline-variant/70 bg-surface-low">
                  <div className="relative h-72 sm:h-80">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveBefore!.imageDataUrl}
                      alt={tr(
                        `Foto antes del ${effectiveBefore!.date}`,
                        `Before photo from ${effectiveBefore!.date}`
                      )}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-lowest/95 text-on-surface text-xs font-semibold shadow-sm">
                      {tr("Antes", "Before")} ·{" "}
                      {formatSpanishDateFull(effectiveBefore!.date, locale)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-mono tabular-nums text-on-surface-variant">
                    <span>
                      {typeof effectiveBefore!.weightKg === "number"
                        ? `${effectiveBefore!.weightKg} kg`
                        : tr("Peso no registrado", "Weight not logged")}
                    </span>
                    <span>
                      {typeof effectiveBefore!.bodyFatPercent === "number"
                        ? `${effectiveBefore!.bodyFatPercent}% ${tr("grasa", "fat")}`
                        : ""}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl overflow-hidden border border-primary/30 bg-surface-low">
                  <div className="relative h-72 sm:h-80">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveAfter!.imageDataUrl}
                      alt={tr(
                        `Foto después del ${effectiveAfter!.date}`,
                        `After photo from ${effectiveAfter!.date}`
                      )}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold shadow-sm">
                      {tr("Después", "After")} ·{" "}
                      {formatSpanishDateFull(effectiveAfter!.date, locale)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-mono tabular-nums text-on-surface-variant">
                    <span>
                      {typeof effectiveAfter!.weightKg === "number"
                        ? `${effectiveAfter!.weightKg} kg`
                        : tr("Peso no registrado", "Weight not logged")}
                    </span>
                    <span>
                      {typeof effectiveAfter!.bodyFatPercent === "number"
                        ? `${effectiveAfter!.bodyFatPercent}% ${tr("grasa", "fat")}`
                        : ""}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="relative rounded-2xl overflow-hidden border border-outline-variant bg-surface-low h-80 sm:h-96 select-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={effectiveAfter!.imageDataUrl}
                    alt={tr(
                      `Foto después del ${effectiveAfter!.date}`,
                      `After photo from ${effectiveAfter!.date}`
                    )}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveBefore!.imageDataUrl}
                      alt={tr(
                        `Foto antes del ${effectiveBefore!.date}`,
                        `Before photo from ${effectiveBefore!.date}`
                      )}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-surface-lowest shadow-md pointer-events-none"
                    style={{ left: `${sliderPos}%` }}
                  >
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-surface-lowest text-primary shadow-md border border-primary/30 flex items-center justify-center">
                      <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>

                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-lowest/90 text-on-surface text-xs font-semibold">
                    {tr("Antes", "Before")} · {effectiveBefore!.date}
                  </span>
                  <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold">
                    {tr("Después", "After")} · {effectiveAfter!.date}
                  </span>
                </div>

                <input
                  type="range"
                  min={5}
                  max={95}
                  value={sliderPos}
                  aria-label={tr(
                    "Deslizador de comparación Antes y Después",
                    "Before and After comparison slider"
                  )}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="w-full accent-[#005036] cursor-pointer"
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* 2. Bloque estrella PRO: Análisis Físico Corporal con IA */}
      <section
        aria-labelledby="body-ai-heading"
        className="relative overflow-hidden rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#002D1E] via-[#00422B] to-[#005538] text-white shadow-botanical-elevated border border-white/10 flex flex-col gap-6"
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
                {!authReady ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[#E2F2E9] text-xs font-semibold">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    {tr("Comprobando sesión...", "Checking session...")}
                  </span>
                ) : isProActive ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FDE68A] text-[#002D1E] text-xs font-bold">
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    {tr("PRO · Análisis IA ilimitados", "PRO · Unlimited AI analyses")}
                  </span>
                ) : isLoggedIn ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[#E2F2E9] text-xs font-semibold font-mono tabular-nums">
                    {remainingAiAnalyses} / 5{" "}
                    {tr(
                      "restantes (Platos, Coach y Físico)",
                      "left (Dishes, Coach & Body)"
                    )}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#FDE68A] text-xs font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    {tr(
                      "Incluido en tus 5 análisis IA gratis/mes",
                      "Included in your 5 free AI analyses/mo"
                    )}
                  </span>
                )}
              </div>
              <h2
                id="body-ai-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1.5 leading-tight"
              >
                {tr("Análisis Físico Corporal con ", "AI Body Physique ")}
                <span className="italic text-[#FDE68A]">
                  {tr("IA", "Analysis")}
                </span>
              </h2>
              <p className="text-sm text-[#D5EAE0]/95 mt-1 max-w-xl">
                {tr(
                  "Evalúa tu evolución de fisionomía, proporciones musculares y descubre qué grupos musculares entrenar más o mejor según tu foto más actual.",
                  "Evaluate your physique progress, muscle proportions, and discover which muscle groups to prioritize based on your latest photo."
                )}
              </p>
            </div>
          </div>

          {canRunBodyAi && effectiveAfter && (
            <button
              type="button"
              onClick={handleRunBodyAnalysis}
              disabled={analyzingBody}
              className="min-h-[50px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {analyzingBody ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{tr("Analizando fotos...", "Analyzing photos...")}</span>
                </>
              ) : (
                <>
                  <Dumbbell className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {report
                      ? tr("Volver a analizar avance", "Re-analyze progress")
                      : tr(
                          "Analizar avance físico y plan de entrenamiento con IA",
                          "Analyze physique progress & AI training plan"
                        )}
                  </span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Vista sin sesión o con cuota gratis agotada (solo tras hidratar) */}
        {authReady && !canRunBodyAi && (
          <div className="relative glass-dark rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/8 border border-white/10 p-4 flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  {tr("Fisionomía y composición", "Physique & composition")}
                </span>
                <p className="text-xs sm:text-sm text-[#D5EAE0]">
                  {tr(
                    "Comparativa visual detallada de tus cambios corporales, postura y definición.",
                    "Detailed visual comparison of your body changes, posture, and definition."
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-white/8 border border-white/10 p-4 flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  {tr("Musculatura y proporciones", "Musculature & proportions")}
                </span>
                <p className="text-xs sm:text-sm text-[#D5EAE0]">
                  {tr(
                    "Puntos fuertes y áreas con mayor margen de desarrollo según tu objetivo.",
                    "Strengths and areas with the most room for growth based on your goal."
                  )}
                </p>
              </div>
              <div className="rounded-2xl bg-white/8 border border-white/10 p-4 flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  {tr("Qué entrenar más o mejor", "What to train more or better")}
                </span>
                <p className="text-xs sm:text-sm text-[#D5EAE0]">
                  {tr(
                    "Grupos musculares prioritarios, ejercicios recomendados y enfoque semanal.",
                    "Priority muscle groups, recommended exercises, and weekly focus."
                  )}
                </p>
              </div>
            </div>

            {!isLoggedIn ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-white/15">
                <div>
                  <p className="font-display text-lg font-semibold text-white">
                    {tr(
                      "Inicia sesión gratis en 10 segundos",
                      "Sign in for free in 10 seconds"
                    )}
                  </p>
                  <p className="text-xs sm:text-sm text-[#C8E7D4]">
                    {tr(
                      "Tendrás 5 análisis IA gratis al mes compartidos entre Platos, Coach semanal y Análisis físico corporal.",
                      "You'll get 5 free AI analyses per month shared across Dishes, Weekly Coach, and Body Analysis."
                    )}
                  </p>
                </div>
                <Link
                  href="/cuenta"
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{tr("Iniciar sesión gratis", "Sign in free")}</span>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-white/15">
                <div>
                  <p className="font-display text-lg font-semibold text-white">
                    {tr(
                      "Has usado tus 5 análisis IA gratis este mes",
                      "You've used your 5 free AI analyses this month"
                    )}
                  </p>
                  <p className="text-xs sm:text-sm text-[#C8E7D4]">
                    {tr(
                      "Activa Nutrievolution PRO (3 meses gratis y después 1,99 €/mes) para análisis ilimitados.",
                      "Activate Nutrievolution PRO (3 months free, then €1.99/mo) for unlimited analyses."
                    )}
                  </p>
                </div>
                <Link
                  href="/cuenta"
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {tr("Activar 3 meses PRO gratis", "Activate 3 free PRO months")}
                  </span>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Si tiene cuota disponible pero no hay ninguna foto todavía */}
        {canRunBodyAi && !effectiveAfter && (
          <div className="relative glass-dark rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#E2F2E9]">
              {tr(
                "Sube al menos una foto de progreso corporal en Evolución para generar tu informe físico y plan de entrenamiento con IA.",
                "Upload at least one body progress photo in Progress to generate your AI physique report and training plan."
              )}
            </p>
            <Link
              href="/evolucion"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#002D1E] text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <span>{tr("Subir foto", "Upload photo")}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {analysisError && (
          <div
            role="alert"
            className="relative rounded-2xl bg-[#FFDAD6] text-[#93000A] px-4 py-3 text-sm font-medium flex items-start gap-2.5"
          >
            <AlertCircle
              className="w-5 h-5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{analysisError}</span>
          </div>
        )}

        {/* Informe completo generado por IA */}
        {report && (
          <div className="relative flex flex-col gap-5 animate-fade-up">
            {/* Resumen general */}
            <div className="glass-light text-on-surface rounded-2xl p-5 flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                {tr("Resumen general", "Overall summary")}
              </span>
              <p className="font-display text-lg sm:text-xl font-medium text-on-surface leading-snug">
                {report.overallSummary}
              </p>
            </div>

            {/* 3 bloques: Fisionomía, Musculatura, Observaciones de salud */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="glass-dark rounded-2xl p-5 flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                  {tr("Avance de fisionomía", "Physique progress")}
                </span>
                <p className="text-sm text-[#ECF7F1] leading-relaxed">
                  {report.physiqueProgress}
                </p>
              </div>
              <div className="glass-dark rounded-2xl p-5 flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6EE7B7]">
                  {tr("Musculatura y proporciones", "Musculature & proportions")}
                </span>
                <p className="text-sm text-[#ECF7F1] leading-relaxed">
                  {report.musculatureAnalysis}
                </p>
              </div>
              <div className="glass-dark rounded-2xl p-5 flex flex-col gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                  <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                  {tr("Observaciones de salud", "Health observations")}
                </span>
                <p className="text-sm text-[#ECF7F1] leading-relaxed">
                  {report.healthObservations}
                </p>
              </div>
            </div>

            {/* Qué partes del cuerpo entrenar más o mejor */}
            {report.trainingPriorities.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Dumbbell
                    className="w-5 h-5 text-[#FDE68A]"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-xl font-semibold text-white">
                    {tr(
                      "Qué partes del cuerpo entrenar más o mejor",
                      "Which body parts to train more or better"
                    )}
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {report.trainingPriorities.map((item, idx) => (
                    <article
                      key={`${item.muscleGroup}-${idx}`}
                      className="rounded-2xl bg-white/12 border border-white/15 p-5 flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display text-lg font-bold text-[#FDE68A]">
                          {item.muscleGroup}
                        </h4>
                        <span className="px-2.5 py-1 rounded-full bg-[#6EE7B7]/20 text-[#A7F3D0] text-xs font-semibold shrink-0">
                          {item.weeklyFocus}
                        </span>
                      </div>
                      <p className="text-sm text-[#ECF7F1] leading-relaxed">
                        {item.reason}
                      </p>
                      {item.recommendedExercises.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.recommendedExercises.map((ex, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-white/12 border border-white/15 text-xs font-semibold text-white"
                            >
                              {ex}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* 3 consejos concretos */}
            {report.nextSteps.length > 0 && (
              <div className="glass-dark rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Target
                    className="w-4 h-4 text-[#FDE68A]"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-base font-semibold text-white">
                    {tr("Próximos pasos recomendados", "Recommended next steps")}
                  </h3>
                </div>
                <ul className="flex flex-col gap-2">
                  {report.nextSteps.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-sm text-[#ECF7F1]"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Aviso deportivo no médico */}
            <p className="text-xs text-[#C8E7D4]/90 leading-relaxed border-t border-white/15 pt-3">
              {report.disclaimer}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
