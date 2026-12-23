"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Crown,
  FileText,
  Image as ImageIcon,
  Loader2,
  LogIn,
  MessageSquareText,
  ScanLine,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import AiResultCard, { type AnalyzerMode } from "@/components/ia/AiResultCard";
import ProPlanCard from "@/components/ia/ProPlanCard";
import CameraCaptureModal from "@/components/shared/CameraCaptureModal";
import {
  compressImageFile,
  fetchLocalImageAsBase64,
  type CompressedImagePayload,
} from "@/components/ia/imageUtils";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { fetchWithAuth } from "@/lib/cloudSync";
import { useI18n } from "@/lib/i18n";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { useNutritionStore } from "@/lib/store";
import type { AiAnalysisResult, MealType } from "@/types/nutrition";

const MEAL_OPTIONS: Array<{ value: MealType; es: string; en: string }> = [
  { value: "breakfast", es: "Desayuno", en: "Breakfast" },
  { value: "lunch", es: "Almuerzo", en: "Lunch" },
  { value: "dinner", es: "Cena", en: "Dinner" },
  { value: "snack", es: "Tentempié", en: "Snack" },
];

const EXAMPLE_DISH = {
  titleEs: "Bol de salmón y quinoa",
  titleEn: "Salmon and quinoa bowl",
  image: "/images/dish-salmon-bowl.png",
  descriptionEs:
    "Salmón a la plancha (160g) con 130g de quinoa cocida, medio aguacate, edamame y tomates cherry.",
  descriptionEn:
    "Grilled salmon (160g) with 130g cooked quinoa, half an avocado, edamame, and cherry tomatoes.",
  mealType: "lunch" as MealType,
};

const QUICK_TEXT_EXAMPLES = [
  {
    labelEs: "Desayuno español",
    labelEn: "Spanish breakfast",
    textEs:
      "2 tostadas de pan integral con tomate triturado, 1 cucharada de aceite de oliva virgen extra y 1 café con leche semidesnatada",
    textEn:
      "2 slices of whole-wheat toast with crushed tomato, 1 tbsp extra virgin olive oil, and 1 latte with semi-skimmed milk",
    mealType: "breakfast" as MealType,
  },
  {
    labelEs: "Comida rápida",
    labelEn: "Quick lunch",
    textEs:
      "1 plato de lentejas estofadas con verduras, 1 pechuga de pollo a la plancha pequeña y 1 manzana mediana",
    textEn:
      "1 bowl of stewed lentils with vegetables, 1 small grilled chicken breast, and 1 medium apple",
    mealType: "lunch" as MealType,
  },
  {
    labelEs: "Merienda proteica",
    labelEn: "Protein snack",
    textEs:
      "1 yogur griego natural 125g, 30g de copos de avena, un puñado de arándanos y 20g de nueces",
    textEn:
      "125g plain Greek yogurt, 30g rolled oats, a handful of blueberries, and 20g walnuts",
    mealType: "snack" as MealType,
  },
];

function normalizeApiResult(raw: unknown): AiAnalysisResult {
  const root =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const payload =
    (root.result as Record<string, unknown>) ||
    (root.data as Record<string, unknown>) ||
    root;

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  const items = rawItems.map((it) => {
    const obj = (it && typeof it === "object"
      ? it
      : {}) as Record<string, unknown>;
    return {
      name: String(obj.name ?? obj.food ?? "Alimento"),
      estimatedGrams: Number(obj.estimatedGrams ?? obj.grams ?? 100) || 100,
      calories: Number(obj.calories ?? obj.kcal ?? 0) || 0,
      protein: Number(obj.protein ?? obj.proteinGrams ?? 0) || 0,
      carbs: Number(obj.carbs ?? obj.carbsGrams ?? 0) || 0,
      fat: Number(obj.fat ?? obj.fatGrams ?? 0) || 0,
      fiber: obj.fiber !== undefined ? Number(obj.fiber) || 0 : undefined,
      confidence:
        obj.confidence !== undefined ? Number(obj.confidence) : undefined,
    };
  });

  const sumCalories = items.reduce((s, i) => s + i.calories, 0);
  const sumProtein = items.reduce((s, i) => s + i.protein, 0);
  const sumCarbs = items.reduce((s, i) => s + i.carbs, 0);
  const sumFat = items.reduce((s, i) => s + i.fat, 0);

  const per100 = payload.per100g as Record<string, unknown> | undefined;

  const totalCalories =
    Number(
      payload.totalCalories ??
        payload.calories ??
        per100?.calories ??
        sumCalories
    ) || 0;
  const totalProtein =
    Number(
      payload.totalProtein ??
        payload.protein ??
        per100?.protein ??
        sumProtein
    ) || 0;
  const totalCarbs =
    Number(
      payload.totalCarbs ?? payload.carbs ?? per100?.carbs ?? sumCarbs
    ) || 0;
  const totalFat =
    Number(payload.totalFat ?? payload.fat ?? per100?.fat ?? sumFat) || 0;
  const totalFiber =
    payload.totalFiber !== undefined
      ? Number(payload.totalFiber) || 0
      : per100?.fiber !== undefined
        ? Number(per100.fiber) || 0
        : undefined;

  const rawConfidence = String(payload.confidence ?? "media").toLowerCase();
  const confidence: "alta" | "media" | "baja" =
    rawConfidence === "alta" || rawConfidence === "high"
      ? "alta"
      : rawConfidence === "baja" || rawConfidence === "low"
        ? "baja"
        : "media";

  return {
    dishName: String(
      payload.dishName ?? payload.productName ?? payload.name ?? "Plato analizado"
    ),
    summary: String(payload.summary ?? payload.notes ?? ""),
    confidence,
    totalCalories: Math.round(totalCalories),
    totalProtein: Math.round(totalProtein * 10) / 10,
    totalCarbs: Math.round(totalCarbs * 10) / 10,
    totalFat: Math.round(totalFat * 10) / 10,
    totalFiber,
    items,
    healthTips: Array.isArray(payload.healthTips)
      ? payload.healthTips.map(String)
      : undefined,
    modelUsed: payload.modelUsed ? String(payload.modelUsed) : undefined,
    analyzedAt: String(payload.analyzedAt ?? new Date().toISOString()),
  };
}

export default function IaPremiumPage() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const {
    hydrated,
    authHydrated,
    cloudUserEmail,
    cloudUserId,
    subscription,
    canUseAi,
    remainingAiAnalyses,
    incrementAiUsage,
    refreshAiQuota,
  } = useNutritionStore();

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const isNativeApp = useIsNativeAndroidApp();
  const [mode, setMode] = useState<AnalyzerMode>("dish");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [description, setDescription] = useState("");
  const [imagePayload, setImagePayload] =
    useState<CompressedImagePayload | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingExample, setLoadingExample] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiAnalysisResult | null>(null);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  function handleModeChange(nextMode: AnalyzerMode) {
    setMode(nextMode);
    setErrorMsg(null);
    setResult(null);
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.85);
      setImagePayload(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr(
              "No se pudo procesar la imagen seleccionada.",
              "Could not process the selected image."
            )
      );
    }
  }

  function handleCameraCapture(dataUrl: string) {
    setErrorMsg(null);
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    setImagePayload({
      dataUrl,
      base64,
      mimeType: "image/jpeg",
    });
  }

  async function runAnalysis(overrides?: {
    mode?: AnalyzerMode;
    text?: string;
    image?: CompressedImagePayload | null;
    mealType?: MealType;
  }) {
    const activeMode = overrides?.mode ?? mode;
    const activeText = (overrides?.text ?? description).trim();
    const activeImage =
      overrides?.image !== undefined ? overrides.image : imagePayload;
    const activeMealType = overrides?.mealType ?? mealType;

    setErrorMsg(null);

    if (authReady && !isLoggedIn) {
      setErrorMsg(
        tr(
          "Inicia sesión gratis en 10 segundos en Cuenta para usar tus 5 análisis IA gratis al mes.",
          "Sign in for free in 10 seconds in Account to use your 5 free AI analyses per month."
        )
      );
      return;
    }

    if (!isProActive && !canUseAi) {
      setErrorMsg(
        tr(
          "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis y después 1,99 €/mes) para análisis ilimitados.",
          "You have used your 5 free AI analyses this month. Activate Nutrievolution PRO (3 months free, then €1.99/mo) for unlimited analyses."
        )
      );
      return;
    }

    if (activeMode === "dish" && !activeImage && !activeText) {
      setErrorMsg(
        tr(
          "Sube una fotografía del plato o describe sus ingredientes para analizarlo.",
          "Upload a photo of your dish or describe its ingredients to analyze it."
        )
      );
      return;
    }

    if (activeMode === "natural_language" && !activeText) {
      setErrorMsg(
        tr(
          "Escribe lo que has comido (por ejemplo: 2 tostadas con tomate, aceite y 1 café con leche).",
          "Type what you ate (e.g., 2 slices of toast with tomato, olive oil, and 1 latte)."
        )
      );
      return;
    }

    if (activeMode === "nutrition_label" && !activeImage && !activeText) {
      setErrorMsg(
        tr(
          "Haz una foto a la tabla nutricional del envase para extraer los valores por 100 g.",
          "Take a photo of the nutrition facts table on the package to extract values per 100 g."
        )
      );
      return;
    }

    setAnalyzing(true);
    try {
      const response = await fetchWithAuth("/api/ai/analyze-dish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: activeMode,
          text: activeText || undefined,
          imageBase64: activeImage?.base64 || undefined,
          mimeType: activeImage?.mimeType || undefined,
          mealType: activeMealType,
          locale,
        }),
      });

      const json = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        if (response.status === 403) {
          void refreshAiQuota();
        }
        throw new Error(
          String(
            json.error ||
              json.message ||
              tr(
                "No se pudo completar el análisis con IA.",
                "Could not complete the AI analysis."
              )
          )
        );
      }

      const normalized = normalizeApiResult(json);
      setResult(normalized);
      incrementAiUsage();
      void refreshAiQuota();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr(
              "Error de conexión con el analizador IA. Inténtalo de nuevo.",
              "Connection error with the AI analyzer. Please try again."
            )
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleQuickDishExample() {
    setErrorMsg(null);
    setLoadingExample(true);
    setMode("dish");
    setMealType(EXAMPLE_DISH.mealType);
    const exampleDesc =
      locale === "en" ? EXAMPLE_DISH.descriptionEn : EXAMPLE_DISH.descriptionEs;
    setDescription(exampleDesc);

    try {
      const payload = await fetchLocalImageAsBase64(
        EXAMPLE_DISH.image,
        1024,
        0.85
      );
      setImagePayload(payload);
      await runAnalysis({
        mode: "dish",
        text: exampleDesc,
        image: payload,
        mealType: EXAMPLE_DISH.mealType,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr(
              "No se pudo cargar el plato de ejemplo.",
              "Could not load the sample dish."
            )
      );
    } finally {
      setLoadingExample(false);
    }
  }

  return (
    <AppShell activeTab="ia-premium">
      <div
        className={`max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 flex flex-col ${
          isNativeApp
            ? "py-2.5 pb-24 gap-3"
            : "py-6 pb-28 lg:pb-10 gap-6"
        }`}
      >
        {/* Cabecera editorial fotográfica */}
        <section
          className={`relative overflow-hidden shadow-botanical-elevated animate-fade-up ${
            isNativeApp ? "rounded-2xl" : "rounded-3xl"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/bg-ai-studio.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="hero-scrim absolute inset-0 bg-gradient-to-r from-[#00291B]/92 via-[#003E29]/82 to-[#005036]/60" />
          <BotanicalCornerOrnament className="pointer-events-none absolute -top-3 -right-3 w-40 h-40 text-[#D5F2E3]/20" />

          <div
            className={`relative flex flex-col lg:flex-row lg:items-end justify-between ${
              isNativeApp
                ? "px-4 py-3 gap-2"
                : "px-6 py-7 sm:px-8 sm:py-9 gap-5"
            }`}
          >
            <div className="max-w-xl">
              {!isNativeApp && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[#E6F4EC] text-xs sm:text-sm font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                  {tr("Escáner IA al instante", "Instant AI Scanner")}
                </span>
              )}
              <h1
                className={`font-display font-semibold text-white tracking-tight leading-[1.12] ${
                  isNativeApp ? "text-xl sm:text-3xl" : "text-3xl sm:text-4xl mt-3"
                }`}
              >
                {tr("Haz foto a tu plato y descubre sus ", "Snap your dish and discover its ")}
                <span className="italic text-[#FDE68A]">macros</span>
              </h1>
              {!isNativeApp && (
                <p className="text-sm sm:text-base text-[#E2F2E9]/95 mt-2.5 leading-relaxed">
                  {tr(
                    "Fácil, rápido y sin líos: sube una foto, escribe lo que has comido o escanea una etiqueta y añádelo a tu día en un toque.",
                    "Easy, fast, and hassle-free: upload a photo, type what you ate, or scan a nutrition label and log it in one tap."
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-end">
              {!authReady ? (
                <div className="glass-dark inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold text-white/85">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>{tr("Comprobando sesión...", "Checking session...")}</span>
                </div>
              ) : !isLoggedIn ? (
                <Link
                  href="/cuenta"
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FDE68A] text-[#002D1E] text-xs font-bold shadow-sm hover:brightness-105 transition"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {tr(
                      "Inicia sesión · 5 análisis IA gratis/mes",
                      "Sign in · 5 free AI analyses/mo"
                    )}
                  </span>
                </Link>
              ) : isProActive ? (
                <div className="glass-dark inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold">
                  <Crown className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                  <span className="text-white">
                    {tr("PRO · Análisis IA ilimitados", "PRO · Unlimited AI analyses")}
                  </span>
                </div>
              ) : (
                <div className="glass-dark inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                  <span className="font-mono tabular-nums text-white">
                    {remainingAiAnalyses} / 5 {tr("restantes", "left")}
                    {!isNativeApp &&
                      tr(" (Platos, Coach y Físico)", " (Dishes, Coach & Body)")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Banner informativo de sesión o cuota agotada (solo tras hidratar) */}
        {authReady && !isLoggedIn ? (
          <div
            className={`rounded-2xl bg-primary-soft border border-primary/25 flex items-center justify-between gap-3 ${
              isNativeApp ? "px-3.5 py-2.5 flex-row" : "px-5 py-4 flex-col sm:flex-row"
            }`}
          >
            <p className="text-xs sm:text-sm font-medium text-on-primary-soft">
              {isNativeApp
                ? tr(
                    "Inicia sesión gratis para usar tus 5 análisis IA al mes.",
                    "Sign in for free to use your 5 AI analyses per month."
                  )
                : tr(
                    "Inicia sesión gratis en 10 segundos para usar tus 5 análisis IA gratis al mes (compartidos entre Platos, Coach semanal y Análisis físico).",
                    "Sign in for free in 10 seconds to use your 5 free AI analyses per month (shared across Dishes, Weekly Coach, and Body Analysis)."
                  )}
            </p>
            <Link
              href="/cuenta"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 hover:bg-primary-container transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{tr("Cuenta", "Account")}</span>
            </Link>
          </div>
        ) : authReady && !isProActive && remainingAiAnalyses === 0 ? (
          <div
            className={`rounded-2xl bg-accent-container/80 border border-accent/25 flex items-center justify-between gap-3 ${
              isNativeApp ? "px-3.5 py-2.5 flex-row" : "px-5 py-4 flex-col sm:flex-row"
            }`}
          >
            <p className="text-xs sm:text-sm font-medium text-on-accent-container">
              {locale === "en" ? (
                <>
                  You have used your <strong>5 free AI analyses</strong> this
                  month. Activate <strong>Nutrievolution PRO</strong> (3 months
                  free, then €1.99/mo).
                </>
              ) : (
                <>
                  Has completado tus <strong>5 análisis IA gratis</strong> de
                  este mes. Activa <strong>Nutrievolution PRO</strong> (3 meses
                  gratis y después 1,99 €/mes).
                </>
              )}
            </p>
            <Link
              href="/cuenta"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 hover:bg-primary-container transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
              <span>{tr("3 meses gratis", "3 months free")}</span>
            </Link>
          </div>
        ) : null}

        {/* Grid 2 columnas escritorio (7/5) / 1 columna móvil */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 items-start ${
            isNativeApp ? "gap-4" : "gap-6"
          }`}
        >
          {/* Columna izquierda (7 cols): Selector de modo + Formulario + Foto */}
          <section
            className={`lg:col-span-7 bg-surface-lowest border border-outline-variant/60 shadow-botanical flex flex-col animate-fade-up-delay-1 ${
              isNativeApp ? "rounded-2xl p-3.5 gap-2.5" : "rounded-3xl p-5 sm:p-6 gap-5"
            }`}
          >
            {/* Selector cápsula de los 3 modos de análisis IA */}
            <div
              className={`grid grid-cols-3 gap-1 bg-surface-container rounded-2xl sm:rounded-full ${
                isNativeApp ? "p-1" : "p-1.5 gap-1.5"
              }`}
              role="tablist"
              aria-label={tr("Modo de análisis IA", "AI analysis mode")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "dish"}
                onClick={() => handleModeChange("dish")}
                className={`px-2 sm:px-3 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  isNativeApp
                    ? "min-h-[36px] py-1.5 flex-row"
                    : "min-h-[44px] py-2 flex-col sm:flex-row"
                } ${
                  mode === "dish"
                    ? "bg-primary text-on-primary shadow-md"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <Utensils className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">{tr("Plato", "Dish")}</span>
                <span className="hidden sm:inline">{tr("Analizar plato", "Analyze dish")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "natural_language"}
                onClick={() => handleModeChange("natural_language")}
                className={`px-2 sm:px-3 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  isNativeApp
                    ? "min-h-[36px] py-1.5 flex-row"
                    : "min-h-[44px] py-2 flex-col sm:flex-row"
                } ${
                  mode === "natural_language"
                    ? "bg-primary text-on-primary shadow-md"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <MessageSquareText
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="sm:hidden">{tr("Texto", "Text")}</span>
                <span className="hidden sm:inline">{tr("Texto natural", "Natural text")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "nutrition_label"}
                onClick={() => handleModeChange("nutrition_label")}
                className={`px-2 sm:px-3 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  isNativeApp
                    ? "min-h-[36px] py-1.5 flex-row"
                    : "min-h-[44px] py-2 flex-col sm:flex-row"
                } ${
                  mode === "nutrition_label"
                    ? "bg-primary text-on-primary shadow-md"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">{tr("Etiqueta", "Label")}</span>
                <span className="hidden sm:inline">{tr("Leer etiqueta", "Scan label")}</span>
              </button>
            </div>

            {/* Input oculto de galería */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
              aria-label={tr("Elegir imagen de la galería", "Choose image from gallery")}
            />

            {/* Bloque visual de foto con animación de escaneo luminoso */}
            {(mode === "dish" || mode === "nutrition_label") && (
              <>
                {imagePayload && imagePayload.dataUrl.trim() ? (
                  <div className="relative rounded-2xl overflow-hidden border border-outline-variant/60 bg-surface-low shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePayload.dataUrl}
                      alt={
                        mode === "nutrition_label"
                          ? tr("Etiqueta nutricional seleccionada", "Selected nutrition label")
                          : tr("Fotografía del plato seleccionado", "Selected dish photo")
                      }
                      className={`w-full object-cover ${
                        isNativeApp ? "h-40 sm:h-64" : "h-64 sm:h-76"
                      }`}
                    />

                    {/* Animación de escaneo luminoso al analizar */}
                    {analyzing && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#002D1E]/35 backdrop-blur-[1px] overflow-hidden flex items-center justify-center"
                      >
                        <div className="animate-scan-line absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#6EE7B7] to-transparent shadow-[0_0_24px_6px_rgba(110,231,183,0.65)]" />
                        <div className="glass-dark px-4 py-2 rounded-full inline-flex items-center gap-2 text-xs font-semibold text-white">
                          <Loader2 className="w-4 h-4 animate-spin text-[#FDE68A]" />
                          <span>{tr("Analizando ingredientes y macros...", "Analyzing ingredients & macros...")}</span>
                        </div>
                      </div>
                    )}

                    {!analyzing && (
                      <button
                        type="button"
                        onClick={() => setImagePayload(null)}
                        aria-label={tr("Quitar fotografía", "Remove photo")}
                        className="glass-light absolute top-3 right-3 min-h-[38px] px-3.5 py-1.5 rounded-full text-on-surface text-xs font-semibold inline-flex items-center gap-1 hover:bg-surface-lowest cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tr("Quitar", "Remove")}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={`relative overflow-hidden rounded-2xl border border-dashed border-primary/35 bg-gradient-to-b from-primary-soft/35 to-surface-low/90 flex flex-col items-center justify-center text-center ${
                      isNativeApp
                        ? "p-3 gap-1.5 min-h-[112px]"
                        : "p-6 sm:p-7 gap-3 min-h-[208px]"
                    }`}
                  >
                    {mode === "dish" && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={EXAMPLE_DISH.image}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-b from-[#F7FAF5]/60 via-[#F7FAF5]/45 to-[#F7FAF5]/80 pointer-events-none"
                        />
                      </>
                    )}

                    <div
                      className={`relative z-10 rounded-xl bg-surface-lowest/95 shadow-sm text-primary flex items-center justify-center ${
                        isNativeApp ? "w-9 h-9" : "w-13 h-13 rounded-2xl"
                      }`}
                    >
                      {mode === "nutrition_label" ? (
                        <FileText className={isNativeApp ? "w-4 h-4" : "w-6 h-6"} aria-hidden="true" />
                      ) : (
                        <Camera className={isNativeApp ? "w-4 h-4" : "w-6 h-6"} aria-hidden="true" />
                      )}
                    </div>
                    <div className="relative z-10">
                      <p
                        className={`font-display font-semibold text-on-surface ${
                          isNativeApp ? "text-sm" : "text-lg"
                        }`}
                      >
                        {mode === "nutrition_label"
                          ? tr("Fotografía la tabla nutricional", "Snap the nutrition label")
                          : tr("Sube una fotografía de tu plato", "Upload a photo of your dish")}
                      </p>
                      {!isNativeApp && (
                        <p className="text-xs sm:text-sm text-on-surface-variant mt-1 max-w-sm">
                          {mode === "nutrition_label"
                            ? tr(
                                "Enfoca bien los valores por 100 g para que la IA los extraiga con precisión.",
                                "Focus clearly on the values per 100 g so AI extracts them accurately."
                              )
                            : tr(
                                "Compresión automática en tu dispositivo antes de calcular ingredientes y gramos.",
                                "Automatic on-device compression before estimating ingredients and grams."
                              )}
                        </p>
                      )}
                    </div>

                    {mode === "dish" && (
                      <button
                        type="button"
                        disabled={analyzing || loadingExample}
                        onClick={handleQuickDishExample}
                        className={`relative z-10 rounded-full bg-surface-lowest/90 border border-primary/25 text-primary font-semibold shadow-xs hover:bg-primary-soft transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer ${
                          isNativeApp
                            ? "min-h-[30px] px-3 py-1 text-[11px]"
                            : "mt-1 min-h-[38px] px-4 py-1.5 text-xs sm:text-sm"
                        }`}
                      >
                        {loadingExample ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        )}
                        <span>{tr("Probar con plato de ejemplo", "Try with a sample dish")}</span>
                      </button>
                    )}
                  </div>
                )}

                <div className={`grid grid-cols-2 ${isNativeApp ? "gap-2" : "gap-3"}`}>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className={`inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-surface-low text-on-surface border border-outline-variant font-semibold text-sm hover:bg-surface-container transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                      isNativeApp ? "min-h-[40px] py-1.5" : "min-h-[46px] py-2.5"
                    }`}
                  >
                    <Camera className="w-4 h-4 text-primary" aria-hidden="true" />
                    <span>{tr("Hacer foto", "Take photo")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className={`inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-surface-low text-on-surface border border-outline-variant font-semibold text-sm hover:bg-surface-container transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                      isNativeApp ? "min-h-[40px] py-1.5" : "min-h-[46px] py-2.5"
                    }`}
                  >
                    <ImageIcon
                      className="w-4 h-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{tr("Galería", "Gallery")}</span>
                  </button>
                </div>
              </>
            )}

            {/* Ejemplos rápidos de texto en modo Lenguaje Natural */}
            {mode === "natural_language" && (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  {tr("Ejemplos rápidos para probar", "Quick examples to try")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TEXT_EXAMPLES.map((ex) => (
                    <button
                      key={ex.labelEs}
                      type="button"
                      onClick={() => {
                        setDescription(locale === "en" ? ex.textEn : ex.textEs);
                        setMealType(ex.mealType);
                      }}
                      className="min-h-[36px] px-3 py-1 rounded-full bg-surface-low border border-outline-variant text-xs font-semibold text-on-surface hover:bg-primary-soft hover:text-on-primary-soft hover:border-primary/30 transition-colors cursor-pointer"
                    >
                      {locale === "en" ? ex.labelEn : ex.labelEs}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Área de descripción / texto */}
            <label className="flex flex-col gap-1.5">
              <span
                className={`font-semibold text-on-surface ${
                  isNativeApp ? "text-xs" : "text-sm"
                }`}
              >
                {mode === "natural_language"
                  ? tr("Describe tu comida en lenguaje natural", "Describe your meal in natural language")
                  : mode === "nutrition_label"
                    ? tr("Nombre del producto o notas (opcional)", "Product name or notes (optional)")
                    : tr("Ingredientes o detalles (opcional si subes foto)", "Ingredients or details (optional if you upload a photo)")}
              </span>
              <textarea
                rows={
                  isNativeApp
                    ? mode === "natural_language"
                      ? 3
                      : 2
                    : mode === "natural_language"
                      ? 4
                      : 3
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  mode === "natural_language"
                    ? tr(
                        "Ej: 2 tostadas integrales con tomate triturado, AOVE y 1 café",
                        "e.g., 2 slices of whole-wheat toast with tomato, olive oil, and 1 coffee"
                      )
                    : mode === "nutrition_label"
                      ? tr(
                          "Ej: Yogur proteico natural",
                          "e.g., Plain high-protein Greek yogurt"
                        )
                      : tr(
                          "Ej: Salmón a la plancha con 120 g de quinoa y aguacate",
                          "e.g., Grilled salmon with 120 g quinoa and avocado"
                        )
                }
                className={`w-full rounded-xl bg-white border-2 border-[#005036]/30 px-3.5 text-on-surface placeholder:text-outline focus:border-[#005036] focus:ring-4 focus:ring-[#005036]/10 focus:outline-none transition-all ${
                  isNativeApp ? "py-2 text-sm" : "py-3 text-base"
                }`}
              />
            </label>

            {/* Selector de toma + Botón principal */}
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between ${
                isNativeApp ? "gap-2.5" : "gap-4 pt-1"
              }`}
            >
              <div
                className={`items-center gap-1.5 ${
                  isNativeApp ? "grid grid-cols-4" : "flex flex-wrap"
                }`}
                role="radiogroup"
                aria-label={tr("Toma del día", "Meal of the day")}
              >
                {MEAL_OPTIONS.map((opt) => {
                  const active = mealType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setMealType(opt.value)}
                      className={`rounded-full font-semibold transition-all duration-150 cursor-pointer ${
                        isNativeApp
                          ? "min-h-[34px] px-2 py-1 text-[11px] text-center truncate"
                          : "min-h-[40px] px-3.5 py-1.5 text-xs"
                      } ${
                        active
                          ? "bg-primary text-on-primary shadow-sm"
                          : "bg-surface-low text-on-surface-variant border border-outline-variant hover:bg-surface-container"
                      }`}
                    >
                      {locale === "en" ? opt.en : opt.es}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={analyzing}
                onClick={() => runAnalysis()}
                className={`inline-flex items-center justify-center gap-2 px-6 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-md hover:bg-primary-container transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer shrink-0 ${
                  isNativeApp ? "min-h-[44px] py-2.5 w-full sm:w-auto" : "min-h-[48px] py-3"
                }`}
              >
                {analyzing ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{tr("Analizando...", "Analyzing...")}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {mode === "natural_language"
                        ? tr("Interpretar comida", "Parse meal")
                        : mode === "nutrition_label"
                          ? tr("Extraer etiqueta", "Extract label")
                          : tr("Analizar plato", "Analyze dish")}
                    </span>
                  </>
                )}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl bg-error-container text-on-error-container px-4 py-3 text-xs font-medium flex items-start gap-2.5 border border-error/20"
              >
                <AlertCircle
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}
          </section>

          {/* Columna derecha (5 cols): Tarjeta de Resultado + Tarjeta PRO */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <AiResultCard
              mode={mode}
              result={result}
              mealType={mealType}
              previewImageUrl={imagePayload?.dataUrl}
            />
            <ProPlanCard />
          </div>
        </div>
      </div>

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
        defaultFacingMode="environment"
        maxDimension={800}
        title={
          mode === "nutrition_label"
            ? tr("Fotografiar etiqueta nutricional", "Snap nutrition label")
            : tr("Fotografiar tu plato", "Snap your dish")
        }
      />
    </AppShell>
  );
}
