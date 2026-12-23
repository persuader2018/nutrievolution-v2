"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Share2,
  Sparkles,
  Trash2,
  SlidersHorizontal,
  Copy,
  BookmarkPlus,
  Send,
  Loader2,
  Plus,
  ArrowRight,
  Database,
  Droplets,
  Flame,
  Scale,
  ScanBarcode,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import GoalsEditorModal from "@/components/diario/GoalsEditorModal";
import StoriesShareModal from "@/components/diario/StoriesShareModal";
import PhotoZoomModal from "@/components/diario/PhotoZoomModal";
import { analyzeNaturalLanguageMeal } from "@/components/diario/naturalLanguageHelper";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { formatDateKey, useNutritionStore } from "@/lib/store";
import { sumMealEntries } from "@/lib/metabolic";
import { useI18n } from "@/lib/i18n";
import type { MealEntry, MealType } from "@/types/nutrition";

const MEAL_CARDS: Array<{
  type: MealType;
  queryParam: string;
  labelEs: string;
  labelEn: string;
  subtitleEs: string;
  subtitleEn: string;
  image: string;
}> = [
  {
    type: "breakfast",
    queryParam: "desayuno",
    labelEs: "Desayuno",
    labelEn: "Breakfast",
    subtitleEs: "Primera energía del día",
    subtitleEn: "First energy of the day",
    image: "/images/meal-desayuno.png",
  },
  {
    type: "lunch",
    queryParam: "almuerzo",
    labelEs: "Almuerzo",
    labelEn: "Lunch",
    subtitleEs: "Comida principal equilibrada",
    subtitleEn: "Balanced main meal",
    image: "/images/meal-almuerzo.png",
  },
  {
    type: "dinner",
    queryParam: "cena",
    labelEs: "Cena",
    labelEn: "Dinner",
    subtitleEs: "Ligera y saciante",
    subtitleEn: "Light and filling",
    image: "/images/meal-cena.png",
  },
  {
    type: "snack",
    queryParam: "otros",
    labelEs: "Tentempié / Otros",
    labelEn: "Snacks / Other",
    subtitleEs: "Entre horas y post-entreno",
    subtitleEn: "Between meals & post-workout",
    image: "/images/meal-snack.png",
  },
];

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

function formatReadableDate(dateKey: string, locale: "es" | "en"): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const formatted = new Intl.DateTimeFormat(
    locale === "en" ? "en-US" : "es-ES",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
    }
  ).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortDate(dateKey: string, locale: "es" | "en"): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const formatted = new Intl.DateTimeFormat(
    locale === "en" ? "en-US" : "es-ES",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
    }
  ).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function DiarioPage() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const mealLabel = (m: MealType) =>
    m === "breakfast"
      ? tr("Desayuno", "Breakfast")
      : m === "lunch"
        ? tr("Almuerzo", "Lunch")
        : m === "dinner"
          ? tr("Cena", "Dinner")
          : tr("Tentempié", "Snacks");
  const {
    selectedDate,
    setSelectedDate,
    profile,
    goals,
    dailyLogs,
    progressPhotos,
    streak,
    updateProfile,
    updateGoals,
    incrementAiUsage,
    getDailyLog,
    addMealEntry,
    deleteMealEntry,
    saveRecipe,
    loadSampleData,
  } = useNutritionStore();

  const isNativeApp = useIsNativeAndroidApp();
  const [nlMealType, setNlMealType] = useState<MealType>("lunch");
  const [nlText, setNlText] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlModalOpen, setNlModalOpen] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const nlInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  const todayKey = formatDateKey(new Date());
  const dayLog = getDailyLog(selectedDate);
  const totals = useMemo(() => sumMealEntries(dayLog.meals), [dayLog.meals]);

  const dayPhoto = useMemo(
    () => progressPhotos.find((p) => p.date === selectedDate) ?? null,
    [progressPhotos, selectedDate]
  );

  // Anillo calórico
  const kcalPct = Math.min(1, totals.calories / Math.max(1, goals.calories));
  const ringCircumference = 314;
  const ringOffset = Math.round(ringCircumference * (1 - kcalPct));
  const kcalDiff = goals.calories - totals.calories;

  // Copiar día anterior
  const handleCopyPreviousDay = () => {
    const prevKey = shiftDateKey(selectedDate, -1);
    const prevLog = dailyLogs[prevKey];
    if (!prevLog || prevLog.meals.length === 0) {
      showToast("No hay comidas registradas en el día anterior.");
      return;
    }
    for (const meal of prevLog.meals) {
      addMealEntry(
        {
          date: selectedDate,
          mealType: meal.mealType,
          foodId: meal.foodId,
          name: meal.name,
          grams: meal.grams,
          calories: meal.calories,
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
          fiber: meal.fiber,
          imageUrl: meal.imageUrl,
          notes: meal.notes,
          source: meal.source,
        },
        selectedDate
      );
    }
    showToast(`Copiadas ${prevLog.meals.length} comidas del día anterior.`);
  };

  // Barra rápida IA en lenguaje natural (usa analyzeNaturalLanguageMeal con auto-refresh JWT)
  const handleNaturalLanguageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlText.trim();
    if (text.length < 2) {
      setNlFeedback({
        tone: "error",
        text: "Escribe primero qué has comido (ej. «2 tostadas con tomate y café con leche»).",
      });
      nlInputRef.current?.focus();
      return;
    }

    setNlLoading(true);
    setNlFeedback(null);
    try {
      const result = await analyzeNaturalLanguageMeal(text, nlMealType, locale);
      if (!result.ok || result.items.length === 0) {
        setNlFeedback({
          tone: "error",
          text:
            result.error ||
            tr(
              "No pudimos analizar esa comida ahora. Inténtalo de nuevo.",
              "Could not analyze that meal right now. Please try again."
            ),
        });
        return;
      }

      for (const item of result.items) {
        addMealEntry(
          {
            date: selectedDate,
            mealType: nlMealType,
            name: item.name,
            grams: item.grams,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            fiber: item.fiber,
            source: "ai",
          },
          selectedDate
        );
      }

      incrementAiUsage();
      setNlText("");
      setNlFeedback({
        tone: "success",
        text: tr(
          `¡Añadido a ${mealLabel(nlMealType)}! ${result.items.length} ${result.items.length === 1 ? "alimento" : "alimentos"} (+${result.totalCalories} kcal).`,
          `Added to ${mealLabel(nlMealType)}! ${result.items.length} ${result.items.length === 1 ? "item" : "items"} (+${result.totalCalories} kcal).`
        ),
      });
    } catch {
      setNlFeedback({
        tone: "error",
        text: "Error de conexión al analizar con IA. Inténtalo de nuevo.",
      });
    } finally {
      setNlLoading(false);
    }
  };

  // Guardar toma como receta
  const handleSaveMealGroupAsRecipe = (
    mealType: MealType,
    groupLabel: string,
    entries: MealEntry[]
  ) => {
    if (entries.length === 0) return;
    const groupTotals = sumMealEntries(entries);
    saveRecipe({
      name: `${groupLabel} frecuente (${entries[0].name.slice(0, 26)})`,
      mealType,
      servings: 1,
      ingredients: entries.map((e) => ({
        foodId: e.foodId,
        name: e.name,
        grams: e.grams,
        calories: e.calories,
        protein: e.protein,
        carbs: e.carbs,
        fat: e.fat,
      })),
      totalCalories: groupTotals.calories,
      totalProtein: groupTotals.protein,
      totalCarbs: groupTotals.carbs,
      totalFat: groupTotals.fat,
      isFavorite: true,
    });
    showToast("Toma guardada en Mis Recetas.");
  };

  const currentWeight = dayLog.weightKg ?? profile.weightKg;
  const currentWaterLiters = (dayLog.water.consumedMl / 1000).toFixed(1);

  return (
    <AppShell activeTab="diario">
      {/* Toast flotante */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-sm font-semibold text-[var(--inverse-on-surface)] shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <div className={isNativeApp ? "space-y-3.5" : "space-y-8"}>
        {/* CABECERA EDITORIAL CON FOTO DE FONDO */}
        <section
          className={`animate-fade-up relative overflow-hidden bg-[#002E1F] text-white shadow-xl ${
            isNativeApp ? "rounded-[22px]" : "rounded-[28px]"
          }`}
        >
          <img
            src="/images/bg-botanical-hero.png"
            alt="Fondo botánico mediterráneo"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-44 w-44 text-white/15" />

          <div
            className={`relative z-10 flex flex-col justify-between lg:flex-row lg:items-end ${
              isNativeApp ? "gap-2.5 p-3.5 sm:p-6" : "gap-4 p-5 sm:p-8"
            }`}
          >
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200 sm:text-xs">
                {formatReadableDate(selectedDate, locale)}
              </p>
              <h2
                className={`font-display font-semibold leading-tight tracking-tight ${
                  isNativeApp
                    ? "text-[22px] sm:text-[32px]"
                    : "text-[26px] sm:text-[38px]"
                }`}
              >
                Tu diario{" "}
                <span className="italic text-[#C8E7D4]">nutricional</span>
              </h2>
              {!isNativeApp && (
                <p className="text-[13px] text-emerald-100/95 sm:text-[15px]">
                  {dayLog.meals.length === 0
                    ? "Empieza añadiendo tu primera comida o carga un día de ejemplo."
                    : `${dayLog.meals.length} ${dayLog.meals.length === 1 ? "alimento registrado" : "alimentos registrados"} hoy · ${totals.calories} kcal acumuladas.`}
                </p>
              )}
            </div>

            {/* Selector de fecha estilizado + acciones calibradas para 360px */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="glass-dark flex items-center rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate(shiftDateKey(selectedDate, -1))
                  }
                  aria-label="Día anterior"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <label className="relative flex min-h-[36px] cursor-pointer items-center gap-1.5 px-2.5 text-[13px] font-semibold text-white">
                  <Calendar className="h-3.5 w-3.5 text-emerald-200" />
                  <span className="whitespace-nowrap">
                    {selectedDate === todayKey
                      ? tr("Hoy", "Today")
                      : formatShortDate(selectedDate, locale)}
                  </span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    aria-label="Seleccionar fecha"
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setSelectedDate(shiftDateKey(selectedDate, 1))}
                  aria-label="Día siguiente"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className="glass-dark min-h-[38px] rounded-full px-3 text-[12.5px] font-semibold text-emerald-100 hover:bg-white/20"
                >
                  Hoy
                </button>
              )}

              {!isNativeApp && (
                <button
                  type="button"
                  onClick={() => {
                    loadSampleData();
                    showToast("Día de ejemplo cargado con comidas y recetas.");
                  }}
                  className="glass-dark inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-white hover:bg-white/20"
                >
                  <Database className="h-3.5 w-3.5 text-emerald-200" />
                  <span>Ejemplo</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setStoriesOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-[#003825] shadow-md transition-transform hover:-translate-y-0.5 hover:bg-[#E6F4EC]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{isNativeApp ? "Compartir" : "Stories 9:16"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* BLOQUE 1 — RESUMEN DE HOY (PROTAGONISTA) */}
        <section
          className={`animate-fade-up-delay-1 relative overflow-hidden border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] shadow-lg ${
            isNativeApp ? "rounded-[22px] p-3.5 sm:p-6" : "rounded-[28px] p-6 sm:p-7"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {!isNativeApp && (
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">
                  {tr("Balance energético", "Energy balance")}
                </p>
              )}
              <h3
                className={`font-display font-semibold text-[var(--on-surface)] ${
                  isNativeApp ? "text-[20px] sm:text-[26px]" : "text-[26px] sm:text-[30px]"
                }`}
              >
                {tr("Resumen de ", "Today's ")}
                <span className="italic text-[var(--primary)]">
                  {tr("hoy", "summary")}
                </span>
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setGoalsModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#005036]/25 bg-[var(--surface-container-low)] font-semibold text-[var(--primary)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] ${
                isNativeApp ? "min-h-[36px] px-3 text-xs" : "min-h-[44px] px-4 text-sm"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{tr("Ajustar metas", "Edit goals")}</span>
            </button>
          </div>

          <div
            className={`grid grid-cols-1 items-center lg:grid-cols-12 ${
              isNativeApp ? "mt-2.5 gap-3" : "mt-6 gap-7"
            }`}
          >
            {/* Anillo SVG grande con cifras en Fraunces */}
            <div
              className={`flex items-center lg:col-span-5 ${
                isNativeApp ? "flex-row gap-3.5" : "flex-col gap-5 sm:flex-row"
              }`}
            >
              <div
                className={`relative flex shrink-0 items-center justify-center ${
                  isNativeApp ? "h-24 w-24 sm:h-32 sm:w-32" : "h-40 w-40"
                }`}
              >
                <svg
                  viewBox="0 0 120 120"
                  className="-rotate-90 h-full w-full"
                  aria-hidden="true"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="var(--surface-container-high)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke={
                      kcalDiff < 0 ? "var(--tertiary)" : "var(--primary)"
                    }
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500 ease-out"
                  />
                </svg>
                <div className="absolute text-center">
                  <p
                    className={`font-display font-bold leading-none text-[var(--on-surface)] tabular-nums ${
                      isNativeApp ? "text-[22px]" : "text-[32px]"
                    }`}
                  >
                    {totals.calories}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--on-surface-variant)]">
                    {tr("de", "of")} {goals.calories} kcal
                  </p>
                </div>
              </div>

              <div
                className={`space-y-1 ${
                  isNativeApp ? "text-left" : "text-center sm:text-left space-y-2"
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--on-surface-variant)]">
                  {tr("Estado calórico", "Calorie status")}
                </p>
                <p
                  className={`inline-flex rounded-full font-mono font-semibold tabular-nums ${
                    isNativeApp ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
                  } ${
                    kcalDiff < 0
                      ? "bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]"
                      : "bg-[var(--primary-soft)] text-[var(--on-primary-soft)]"
                  }`}
                >
                  {kcalDiff >= 0
                    ? tr(
                        `Te quedan ${kcalDiff} kcal`,
                        `${kcalDiff} kcal left`
                      )
                    : tr(
                        `Exceso de +${Math.abs(kcalDiff)} kcal`,
                        `+${Math.abs(kcalDiff)} kcal over`
                      )}
                </p>
                <p
                  className={`text-[var(--on-surface-variant)] ${
                    isNativeApp ? "text-xs" : "text-sm"
                  }`}
                >
                  {Math.round(kcalPct * 100)}%{" "}
                  {tr("del objetivo completado", "of goal reached")}
                </p>
              </div>
            </div>

            {/* 3 Tarjetas de macros animadas (Proteína #0F766E, Carbos #B45309, Grasas TERRACOTA #914847) */}
            <div
              className={`grid lg:col-span-7 ${
                isNativeApp ? "grid-cols-3 gap-2" : "grid-cols-1 gap-3 sm:grid-cols-3"
              }`}
            >
              {[
                {
                  label: tr("Proteínas", "Protein"),
                  shortLabel: tr("Proteínas", "Protein"),
                  current: totals.protein,
                  target: goals.proteinGrams,
                  color: "#0F766E",
                  softBg: "rgba(15, 118, 110, 0.08)",
                },
                {
                  label: tr("Carbohidratos", "Carbs"),
                  shortLabel: tr("Carbos", "Carbs"),
                  current: totals.carbs,
                  target: goals.carbsGrams,
                  color: "#B45309",
                  softBg: "rgba(180, 83, 9, 0.08)",
                },
                {
                  label: tr("Grasas", "Fat"),
                  shortLabel: tr("Grasas", "Fat"),
                  current: totals.fat,
                  target: goals.fatGrams,
                  color: "#914847",
                  softBg: "rgba(145, 72, 71, 0.09)",
                },
              ].map((m) => {
                const pct = Math.min(
                  100,
                  Math.round((m.current / Math.max(1, m.target)) * 100)
                );
                return (
                  <div
                    key={m.label}
                    className={`border border-[var(--outline-variant)]/80 transition-transform duration-200 hover:-translate-y-0.5 ${
                      isNativeApp ? "rounded-xl p-2.5" : "rounded-2xl p-4"
                    }`}
                    style={{ backgroundColor: m.softBg }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-bold uppercase tracking-wide ${
                          isNativeApp ? "text-[10px]" : "text-xs"
                        }`}
                        style={{ color: m.color }}
                      >
                        {isNativeApp ? m.shortLabel : m.label}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          isNativeApp ? "text-[11px]" : "text-sm"
                        }`}
                        style={{ color: m.color }}
                      >
                        {pct}%
                      </span>
                    </div>
                    <p
                      className={`font-display font-bold leading-none text-[var(--on-surface)] tabular-nums ${
                        isNativeApp ? "mt-1.5 text-[19px]" : "mt-2 text-[28px]"
                      }`}
                    >
                      {m.current}g
                    </p>
                    <p
                      className={`font-mono font-medium text-[var(--on-surface-variant)] tabular-nums ${
                        isNativeApp ? "mt-0.5 text-[10px]" : "mt-1 text-xs"
                      }`}
                    >
                      Meta: {m.target}g
                    </p>
                    <div
                      className={`overflow-hidden rounded-full bg-white/80 ${
                        isNativeApp ? "mt-1.5 h-1.5" : "mt-3 h-2.5"
                      }`}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Barra rápida de IA en lenguaje natural: en app Android es botón que abre ventana flotante */}
          {isNativeApp ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  setNlModalOpen(true);
                  window.setTimeout(() => nlInputRef.current?.focus(), 80);
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#005036]/25 bg-[#E6F4EC] px-4 text-sm font-bold text-[#003825] shadow-xs transition-colors hover:bg-[#005036] hover:text-white"
              >
                <Sparkles className="h-4 w-4 text-[#005036]" />
                <span>Añadir con IA</span>
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border-2 border-[#005036]/20 bg-[#E6F4EC]/45 p-3.5 sm:p-4">
              <form
                onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2 sm:w-44">
                  <Sparkles className="h-5 w-5 shrink-0 text-[#005036]" />
                  <select
                    value={nlMealType}
                    onChange={(e) => setNlMealType(e.target.value as MealType)}
                    aria-label="Toma para añadir con IA"
                    className="min-h-[48px] w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3 text-base font-semibold text-[var(--on-surface)] focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                  >
                    <option value="breakfast">Desayuno</option>
                    <option value="lunch">Almuerzo</option>
                    <option value="dinner">Cena</option>
                    <option value="snack">Tentempié</option>
                  </select>
                </div>

                <input
                  ref={nlInputRef}
                  type="text"
                  value={nlText}
                  onChange={(e) => {
                    setNlText(e.target.value);
                    if (nlFeedback?.tone === "error") setNlFeedback(null);
                  }}
                  placeholder="Añade con IA: «2 tostadas con tomate, AOVE y café»"
                  className="min-h-[48px] flex-1 rounded-xl border-2 border-[#005036]/30 bg-white px-4 text-base text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                />

                <button
                  type="submit"
                  disabled={nlLoading}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#005036] px-5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#186A4B] disabled:opacity-60"
                >
                  {nlLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Analizando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Añadir con IA</span>
                    </>
                  )}
                </button>
              </form>

              {nlFeedback && (
                <div
                  role="status"
                  className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
                    nlFeedback.tone === "success"
                      ? "border-[#005036]/30 bg-[#E6F4EC] text-[#003825]"
                      : "border-[#BA1A1A]/30 bg-[#FFDAD6] text-[#93000A]"
                  }`}
                >
                  {nlFeedback.tone === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005036]" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#BA1A1A]" />
                  )}
                  <span>{nlFeedback.text}</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* BLOQUE 2 (INMEDIATAMENTE A CONTINUACIÓN) — DIARIO DE COMIDAS DE HOY */}
        <section className="animate-fade-up-delay-2 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">
                {tr("Tus 4 tomas del día", "Your 4 daily meals")}
              </p>
              <h3 className="font-display text-[28px] font-semibold leading-tight text-[var(--on-surface)] sm:text-[32px]">
                {tr("Diario de ", "Today's ")}
                <span className="italic text-[var(--primary)]">
                  {tr("comidas", "meals")}
                </span>
                {tr(" de hoy", "")}
              </h3>
            </div>

            <button
              type="button"
              onClick={handleCopyPreviousDay}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-4 text-sm font-semibold text-[var(--on-surface)] shadow-xs transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
            >
              <Copy className="h-4 w-4" />
              <span>{tr("Copiar día anterior", "Copy previous day")}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {MEAL_CARDS.map((card) => {
              const entries = dayLog.meals.filter(
                (m) => m.mealType === card.type
              );
              const sub = sumMealEntries(entries);
              return (
                <article
                  key={card.type}
                  className="card-elevated flex flex-col overflow-hidden rounded-[26px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]"
                >
                  {/* Foto editorial de cabecera */}
                  <div className="group relative h-44 overflow-hidden bg-[#00291B]">
                    <img
                      src={card.image}
                      alt={tr(card.labelEs, card.labelEn)}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/85 via-[#002216]/35 to-transparent" />

                    <div className="glass-dark absolute right-3.5 top-3.5 flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-xs font-semibold tabular-nums">
                      <span>{sub.calories} kcal</span>
                      <span className="text-emerald-200">·</span>
                      <span className="text-emerald-200">{sub.protein}g P</span>
                    </div>

                    <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2 text-white">
                      <div>
                        <h4 className="font-display text-[24px] font-semibold leading-tight">
                          {tr(card.labelEs, card.labelEn)}
                        </h4>
                        <p className="text-xs text-emerald-100/90 sm:text-sm">
                          {tr(card.subtitleEs, card.subtitleEn)}
                        </p>
                      </div>

                      <Link
                        href={`/diario/alimentos?meal=${card.queryParam}`}
                        className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-[#003825] shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#E6F4EC]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>{tr("Añadir", "Add")}</span>
                      </Link>
                    </div>
                  </div>

                  {/* Listado de alimentos tomados */}
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    {entries.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)]/60 px-4 py-6 text-center">
                        <p className="text-sm font-medium text-[var(--on-surface-variant)]">
                          {tr(
                            `Sin alimentos registrados en ${card.labelEs.toLowerCase()}.`,
                            `No foods logged for ${card.labelEn.toLowerCase()} yet.`
                          )}
                        </p>
                        <Link
                          href={`/diario/alimentos?meal=${card.queryParam}`}
                          className="mt-2.5 inline-flex min-h-[40px] items-center gap-1 text-sm font-bold text-[var(--primary)] hover:underline"
                        >
                          <Plus className="h-4 w-4" />
                          <span>
                            {tr("Añadir primer alimento", "Add first food")}
                          </span>
                        </Link>
                      </div>
                    ) : (
                      <>
                        <ul className="space-y-2.5">
                          {entries.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--outline-variant)]/70 bg-[var(--surface-container-low)]/55 p-3.5 transition-colors hover:bg-[var(--surface-container-low)]"
                            >
                              {entry.imageUrl && entry.imageUrl.trim() && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomPhoto({
                                      url: entry.imageUrl!,
                                      title: entry.name,
                                    })
                                  }
                                  className="h-12 w-12 shrink-0 overflow-hidden rounded-xl"
                                >
                                  <img
                                    src={entry.imageUrl}
                                    alt={entry.name}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              )}

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-base font-semibold text-[var(--on-surface)]">
                                  {entry.name}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs tabular-nums sm:text-sm">
                                  <span className="font-semibold text-[var(--on-surface)]">
                                    {entry.grams}g · {entry.calories} kcal
                                  </span>
                                  <span className="text-[#0F766E]">
                                    P {entry.protein}g
                                  </span>
                                  <span className="text-[#B45309]">
                                    C {entry.carbs}g
                                  </span>
                                  <span className="text-[#914847]">
                                    G {entry.fat}g
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  deleteMealEntry(selectedDate, entry.id)
                                }
                                aria-label={`Eliminar ${entry.name}`}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--outline)] transition-colors hover:bg-[var(--error-container)] hover:text-[var(--error)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--outline-variant)]/70 pt-3">
                          <span className="font-mono text-xs font-medium text-[var(--on-surface-variant)] tabular-nums sm:text-sm">
                            C {sub.carbs}g · G {sub.fat}g
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveMealGroupAsRecipe(
                                card.type,
                                tr(card.labelEs, card.labelEn),
                                entries
                              )
                            }
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-white px-3.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] sm:text-sm"
                          >
                            <BookmarkPlus className="h-4 w-4" />
                            <span>{tr("Guardar receta", "Save recipe")}</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* BLOQUE 3 — ACCESOS RÁPIDOS VISUALES (solo escritorio; en móvil ya existe la barra inferior) */}
        <section className="animate-fade-up-delay-3 hidden space-y-4 md:block">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">
              Accesos directos
            </p>
            <h3 className="font-display text-[26px] font-semibold text-[var(--on-surface)] sm:text-[30px]">
              Continúa tu{" "}
              <span className="italic text-[var(--primary)]">seguimiento</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* 1. Añadir Alimentos */}
            <Link
              href="/diario/alimentos"
              className="card-elevated group relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-[26px] bg-[#00291B] p-6 text-white"
            >
              <img
                src="/images/dish-chicken-med.png"
                alt="Añadir alimentos españoles y escáner"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/92 via-[#002216]/55 to-[#002216]/25" />

              <div className="relative z-10">
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-emerald-100">
                  <ScanBarcode className="h-3.5 w-3.5" />
                  285+ alimentos · Online · EAN
                </span>
              </div>

              <div className="relative z-10 mt-6">
                <h4 className="font-display text-[23px] font-semibold leading-tight">
                  Añadir Alimentos
                </h4>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-200 transition-transform group-hover:translate-x-1">
                  <span>Base española, Open Food Facts y recetas</span>
                  <ArrowRight className="h-4 w-4" />
                </p>
              </div>
            </Link>

            {/* 2. Añadir Hidratación */}
            <Link
              href="/hidratacion"
              className="card-elevated group relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-[26px] bg-[#00332C] p-6 text-white"
            >
              <img
                src="/images/bg-hydration.png"
                alt="Añadir hidratación diaria"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#002620]/92 via-[#002620]/55 to-[#002620]/25" />

              <div className="relative z-10 flex flex-wrap gap-2">
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                  <Droplets className="h-3.5 w-3.5 text-sky-200" />
                  {currentWaterLiters} L hoy
                </span>
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  Racha {streak.currentStreak}d
                </span>
              </div>

              <div className="relative z-10 mt-6">
                <h4 className="font-display text-[23px] font-semibold leading-tight">
                  Añadir Hidratación
                </h4>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-200 transition-transform group-hover:translate-x-1">
                  <span>Botella interactiva y racha diaria</span>
                  <ArrowRight className="h-4 w-4" />
                </p>
              </div>
            </Link>

            {/* 3. Registro corporal y Evolución */}
            <Link
              href="/evolucion"
              className="card-elevated group relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-[26px] bg-[#002E1F] p-6 text-white"
            >
              <img
                src="/images/bg-botanical-hero.png"
                alt="Registro corporal y evolución"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/92 via-[#002216]/55 to-[#002216]/25" />

              <div className="relative z-10 flex flex-wrap gap-2">
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                  <Scale className="h-3.5 w-3.5 text-emerald-200" />
                  {currentWeight} kg
                </span>
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-emerald-100">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Gráficas · Fotos · Stories
                </span>
              </div>

              <div className="relative z-10 mt-6">
                <h4 className="font-display text-[23px] font-semibold leading-tight">
                  Registro corporal y Evolución
                </h4>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-200 transition-transform group-hover:translate-x-1">
                  <span>Peso, foto corporal, gráficas y Coach IA</span>
                  <ArrowRight className="h-4 w-4" />
                </p>
              </div>
            </Link>

            {/* 4. Analizar Plato con IA */}
            <Link
              href="/ia-premium"
              className="card-elevated group relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-[26px] bg-[#00291B] p-6 text-white"
            >
              <img
                src="/images/dish-salmon-bowl.png"
                alt="Analizar plato con inteligencia artificial"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/92 via-[#002216]/55 to-[#002216]/25" />

              <div className="relative z-10">
                <span className="glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Foto · Texto · Etiqueta
                </span>
              </div>

              <div className="relative z-10 mt-6">
                <h4 className="font-display text-[23px] font-semibold leading-tight">
                  Analizar Plato con IA
                </h4>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-200 transition-transform group-hover:translate-x-1">
                  <span>Fotografía tu plato y calcula macros</span>
                  <ArrowRight className="h-4 w-4" />
                </p>
              </div>
            </Link>
          </div>
        </section>
      </div>

      {/* Modales */}
      <GoalsEditorModal
        open={goalsModalOpen}
        onClose={() => setGoalsModalOpen(false)}
        profile={profile}
        goals={goals}
        onSaveProfileAndGoals={(patch, recalculate, manual) => {
          updateProfile(patch, recalculate);
          if (!recalculate && manual) {
            updateGoals(manual);
          }
          showToast("Metas nutricionales actualizadas.");
        }}
      />

      <StoriesShareModal
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
        dateLabel={formatShortDate(selectedDate, locale)}
        totals={totals}
        goals={goals}
        weightKg={dayLog.weightKg}
        bodyFatPercent={dayLog.bodyFatPercent ?? dayPhoto?.bodyFatPercent}
        bodyPhotoUrl={dayPhoto?.imageDataUrl}
      />

      {isNativeApp && nlModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Añadir comida con IA"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setNlModalOpen(false)}
        >
          <div
            className="animate-fade-up relative w-full max-w-md rounded-3xl border-2 border-[#005036]/30 bg-[#E6F4EC] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#005036]" />
                <h3 className="font-display text-lg font-bold text-[#003825]">
                  Añadir con IA
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNlModalOpen(false)}
                aria-label="Cerrar ventana"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#003825] shadow-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
              className="flex flex-col gap-3"
            >
              <select
                value={nlMealType}
                onChange={(e) => setNlMealType(e.target.value as MealType)}
                aria-label="Toma para añadir con IA"
                className="min-h-[46px] w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3 text-base font-semibold text-[var(--on-surface)] focus:border-[#005036] focus:outline-none"
              >
                <option value="breakfast">Desayuno</option>
                <option value="lunch">Almuerzo</option>
                <option value="dinner">Cena</option>
                <option value="snack">Tentempié</option>
              </select>

              <input
                ref={nlInputRef}
                type="text"
                value={nlText}
                onChange={(e) => {
                  setNlText(e.target.value);
                  if (nlFeedback?.tone === "error") setNlFeedback(null);
                }}
                placeholder="Ej: 2 tostadas con tomate, AOVE y café"
                className="min-h-[46px] w-full rounded-xl border-2 border-[#005036]/30 bg-white px-4 text-base text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[#005036] focus:outline-none"
              />

              <button
                type="submit"
                disabled={nlLoading}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#005036] px-5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#186A4B] disabled:opacity-60"
              >
                {nlLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Analizando...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Añadir con IA</span>
                  </>
                )}
              </button>
            </form>

            {nlFeedback && (
              <div
                role="status"
                className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
                  nlFeedback.tone === "success"
                    ? "border-[#005036]/30 bg-white text-[#003825]"
                    : "border-[#BA1A1A]/30 bg-[#FFDAD6] text-[#93000A]"
                }`}
              >
                {nlFeedback.tone === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005036]" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#BA1A1A]" />
                )}
                <span>{nlFeedback.text}</span>
              </div>
            )}
          </div>
        </div>
      )}

      <PhotoZoomModal
        imageUrl={zoomPhoto?.url ?? null}
        title={zoomPhoto?.title}
        onClose={() => setZoomPhoto(null)}
      />
    </AppShell>
  );
}
