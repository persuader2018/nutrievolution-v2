"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Sparkles,
  Send,
  Loader2,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import FoodDatabaseSection from "@/components/diario/FoodDatabaseSection";
import BarcodeScannerModal from "@/components/diario/BarcodeScannerModal";
import { extractAiItemsFromResponse } from "@/components/diario/naturalLanguageHelper";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { formatDateKey, useNutritionStore } from "@/lib/store";
import { calculateMacrosForGrams } from "@/lib/metabolic";
import type { FoodItem, MealType } from "@/types/nutrition";

const QUERY_TO_MEAL: Record<string, MealType> = {
  desayuno: "breakfast",
  breakfast: "breakfast",
  almuerzo: "lunch",
  comida: "lunch",
  lunch: "lunch",
  cena: "dinner",
  dinner: "dinner",
  otros: "snack",
  snack: "snack",
  tentempie: "snack",
};

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  dinner: "Cena",
  snack: "Tentempié / Otros",
};

function AlimentosContent() {
  const searchParams = useSearchParams();
  const {
    selectedDate,
    dailyLogs,
    customFoods,
    favoriteFoodIds,
    savedRecipes,
    canUseAi,
    incrementAiUsage,
    addMealEntry,
    deleteRecipe,
    logRecipeToDay,
    toggleFavoriteFood,
    exportBackupJson,
    importBackupJson,
  } = useNutritionStore();

  const [selectedMealType, setSelectedMealType] = useState<MealType>("lunch");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [nlText, setNlText] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [addedCount, setAddedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const nlInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const param = searchParams.get("meal")?.toLowerCase().trim();
    if (param && QUERY_TO_MEAL[param]) {
      setSelectedMealType(QUERY_TO_MEAL[param]);
    }
  }, [searchParams]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  const handleAddFood = (
    food: FoodItem,
    grams: number,
    mealType: MealType = selectedMealType
  ) => {
    const macros = calculateMacrosForGrams(food, grams);
    addMealEntry(
      {
        date: selectedDate,
        mealType,
        foodId: food.id,
        name: food.brand ? `${food.name} (${food.brand})` : food.name,
        grams,
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
        fiber: macros.fiber,
        source: food.barcode ? "barcode" : "search",
      },
      selectedDate
    );
    setAddedCount((c) => c + 1);
    showToast(
      `Añadido a ${MEAL_LABELS[mealType]}: ${food.name} (+${macros.calories} kcal)`
    );
  };

  const handleNaturalLanguageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlText.trim();
    if (text.length < 2) {
      setNlFeedback({
        tone: "error",
        text: "Escribe primero lo que has comido (por ejemplo: «2 tostadas con tomate y café con leche»).",
      });
      nlInputRef.current?.focus();
      return;
    }
    if (!canUseAi) {
      setNlFeedback({
        tone: "error",
        text: "Has alcanzado el límite de 5 análisis gratuitos este mes. Activa PRO en Cuenta.",
      });
      return;
    }

    setNlLoading(true);
    setNlFeedback(null);
    try {
      const res = await fetch("/api/ai/analyze-dish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "natural_language",
          text,
          mealType: selectedMealType,
        }),
      });
      const raw = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNlFeedback({
          tone: "error",
          text:
            raw.error ||
            "No pudimos analizar esa comida ahora. Inténtalo de nuevo.",
        });
        return;
      }

      const { items, totalCalories } = extractAiItemsFromResponse(raw, text);
      if (items.length === 0) {
        setNlFeedback({
          tone: "error",
          text: "La IA no pudo identificar alimentos concretos. Prueba indicando cantidades (ej. «150g pollo con arroz»).",
        });
        return;
      }

      for (const item of items) {
        addMealEntry(
          {
            date: selectedDate,
            mealType: selectedMealType,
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
      setAddedCount((c) => c + items.length);
      setNlText("");
      setNlFeedback({
        tone: "success",
        text: `¡Añadido a ${MEAL_LABELS[selectedMealType]}! ${items.length} ${items.length === 1 ? "alimento" : "alimentos"} (+${totalCalories} kcal).`,
      });
    } catch {
      setNlFeedback({
        tone: "error",
        text: "Error de conexión al analizar con IA. Comprueba tu conexión e inténtalo de nuevo.",
      });
    } finally {
      setNlLoading(false);
    }
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrievolution-backup-${formatDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Copia de seguridad JSON descargada.");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    showToast(
      res.ok
        ? "Copia de seguridad restaurada correctamente."
        : res.error || "Archivo no válido."
    );
  };

  return (
    <AppShell
      activeTab="alimentos"
      pageTitle="Añadir comida"
      pageSubtitle="Base de 285+ alimentos españoles, escáner EAN y recetas"
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-sm font-semibold text-[var(--inverse-on-surface)] shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <div className="space-y-6">
        {/* Cabecera fotográfica */}
        <section className="animate-fade-up relative overflow-hidden rounded-[28px] bg-[#00291B] text-white shadow-xl">
          <img
            src="/images/dish-chicken-med.png"
            alt="Alimentos frescos mediterráneos"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-40 w-40 text-white/15" />

          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-end sm:p-8">
            <div className="space-y-2.5">
              <Link
                href="/diario"
                className="glass-dark inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-emerald-100 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver al Diario</span>
              </Link>
              <h2 className="font-display text-[30px] font-semibold leading-tight sm:text-[38px]">
                Añade alimentos a{" "}
                <span className="italic text-[#C8E7D4]">
                  {MEAL_LABELS[selectedMealType]}
                </span>
              </h2>
              <p className="text-sm text-emerald-100/90 sm:text-base">
                Sigue los 3 pasos: elige comida, busca local u online (o escribe
                con IA) e indica la cantidad.
              </p>
            </div>

            {addedCount > 0 && (
              <Link
                href="/diario"
                className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#003825] shadow-md hover:bg-[#E6F4EC]"
              >
                <CheckCircle2 className="h-4 w-4 text-[#005036]" />
                <span>Ver {addedCount} añadidos en el Diario</span>
              </Link>
            )}
          </div>
        </section>

        {/* Entrada rápida IA en lenguaje natural */}
        <section className="animate-fade-up-delay-1 rounded-[24px] border-2 border-[#005036]/20 bg-[#E6F4EC]/55 p-5 shadow-botanical sm:p-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#005036] sm:text-sm">
            <Sparkles className="h-4 w-4" />
            <span>¿Prefieres escribirlo con tus palabras? (IA rápida)</span>
          </div>
          <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
            Describe tu comida y la IA calculará los ingredientes, gramos y
            calorías automáticamente.
          </p>

          <form
            onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
            className="mt-3.5 flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              ref={nlInputRef}
              type="text"
              value={nlText}
              onChange={(e) => {
                setNlText(e.target.value);
                if (nlFeedback?.tone === "error") setNlFeedback(null);
              }}
              placeholder="Ej: 2 tostadas con tomate, aceite de oliva y 1 café con leche"
              className="min-h-[50px] flex-1 rounded-2xl border-2 border-[#005036]/30 bg-white px-4 text-base font-medium text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
            />
            <button
              type="submit"
              disabled={nlLoading}
              className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#005036] px-6 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#186A4B] disabled:opacity-60"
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
              className={`mt-3 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${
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
        </section>

        {/* Base de Alimentos completa en 3 pasos + Open Food Facts + Escáner + Mis Recetas */}
        <div className="animate-fade-up-delay-2">
          <FoodDatabaseSection
            dailyLogs={dailyLogs}
            customFoods={customFoods}
            favoriteFoodIds={favoriteFoodIds}
            savedRecipes={savedRecipes}
            selectedMealType={selectedMealType}
            onChangeMealType={setSelectedMealType}
            onAddFood={handleAddFood}
            onToggleFavorite={toggleFavoriteFood}
            onOpenScanner={() => setScannerOpen(true)}
            onLogRecipe={(recipeId, mealType) => {
              logRecipeToDay(recipeId, mealType, selectedDate);
              setAddedCount((c) => c + 1);
              showToast(`Receta añadida a ${MEAL_LABELS[mealType]}.`);
            }}
            onDeleteRecipe={(recipeId) => {
              deleteRecipe(recipeId);
              showToast("Receta eliminada.");
            }}
          />
        </div>

        {/* Copia de seguridad y restauración JSON */}
        <section className="animate-fade-up-delay-3 rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--on-surface)]">
                Copia de seguridad y restauración
              </h3>
              <p className="mt-0.5 text-sm text-[var(--on-surface-variant)]">
                Exporta o restaura tu diario completo, recetas, metas y fotos en
                formato JSON.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-4 text-sm font-semibold text-[var(--on-surface)] hover:border-[#005036]"
              >
                <Download className="h-4 w-4 text-[#005036]" />
                <span>Exportar JSON</span>
              </button>

              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportBackup(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[var(--outline-variant)] bg-white px-4 text-sm font-semibold text-[var(--on-surface)] hover:border-[#005036]"
              >
                <Upload className="h-4 w-4 text-[#005036]" />
                <span>Restaurar JSON</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSelectFood={(food, grams) =>
          handleAddFood(food, grams, selectedMealType)
        }
      />
    </AppShell>
  );
}

export default function AlimentosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-base font-medium text-[var(--on-surface-variant)]">
          Cargando base de alimentos...
        </div>
      }
    >
      <AlimentosContent />
    </Suspense>
  );
}
