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
} from "lucide-react";
import AppShell from "@/components/AppShell";
import FoodDatabaseSection from "@/components/diario/FoodDatabaseSection";
import BarcodeScannerModal from "@/components/diario/BarcodeScannerModal";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { formatDateKey, useNutritionStore } from "@/lib/store";
import { calculateMacrosForGrams } from "@/lib/metabolic";
import type { AiAnalysisResult, FoodItem, MealType } from "@/types/nutrition";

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
  const [addedCount, setAddedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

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
    }, 3400);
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
    showToast(`Añadido a ${MEAL_LABELS[mealType]}: ${food.name} (${grams}g)`);
  };

  const handleNaturalLanguageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlText.trim();
    if (text.length < 3) return;
    if (!canUseAi) {
      showToast(
        "Has alcanzado el límite de 5 análisis gratuitos este mes. Activa PRO en Cuenta."
      );
      return;
    }

    setNlLoading(true);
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
      const data = (await res.json()) as {
        result?: AiAnalysisResult;
        analysis?: AiAnalysisResult;
        error?: string;
      };
      const analysis = data.result ?? data.analysis;
      if (!res.ok || !analysis) {
        showToast(data.error || "No pudimos analizar esa comida ahora.");
        return;
      }

      if (Array.isArray(analysis.items) && analysis.items.length > 0) {
        for (const item of analysis.items) {
          addMealEntry(
            {
              date: selectedDate,
              mealType: selectedMealType,
              name: item.name,
              grams: Math.round(item.estimatedGrams || 100),
              calories: Math.round(item.calories || 0),
              protein: Math.round((item.protein || 0) * 10) / 10,
              carbs: Math.round((item.carbs || 0) * 10) / 10,
              fat: Math.round((item.fat || 0) * 10) / 10,
              fiber: item.fiber,
              source: "ai",
            },
            selectedDate
          );
        }
        setAddedCount((c) => c + analysis.items.length);
        showToast(
          `IA añadió ${analysis.items.length} ${analysis.items.length === 1 ? "alimento" : "alimentos"} a ${MEAL_LABELS[selectedMealType]}.`
        );
      } else {
        addMealEntry(
          {
            date: selectedDate,
            mealType: selectedMealType,
            name: analysis.dishName || text,
            grams: 250,
            calories: Math.round(analysis.totalCalories || 0),
            protein: Math.round((analysis.totalProtein || 0) * 10) / 10,
            carbs: Math.round((analysis.totalCarbs || 0) * 10) / 10,
            fat: Math.round((analysis.totalFat || 0) * 10) / 10,
            source: "ai",
          },
          selectedDate
        );
        setAddedCount((c) => c + 1);
        showToast(`IA añadió «${analysis.dishName}» al diario.`);
      }

      incrementAiUsage();
      setNlText("");
    } catch {
      showToast("Error de conexión al analizar con IA.");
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
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-[13px] font-semibold text-[var(--inverse-on-surface)] shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <div className="space-y-6">
        {/* Cabecera fotográfica suave */}
        <section className="animate-fade-up relative overflow-hidden rounded-[28px] bg-[#00291B] text-white shadow-xl">
          <img
            src="/images/dish-chicken-med.png"
            alt="Alimentos frescos mediterráneos"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-40 w-40 text-white/15" />

          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-end sm:p-8">
            <div className="space-y-2">
              <Link
                href="/diario"
                className="glass-dark inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-emerald-100 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Volver al Diario</span>
              </Link>
              <h2 className="font-display text-[28px] font-semibold leading-tight sm:text-[36px]">
                Añade alimentos a{" "}
                <span className="italic text-[#C8E7D4]">
                  {MEAL_LABELS[selectedMealType]}
                </span>
              </h2>
              <p className="text-[14px] text-emerald-100/90">
                Busca en la base española, escanea un código de barras o añade
                con IA en lenguaje natural.
              </p>
            </div>

            {addedCount > 0 && (
              <Link
                href="/diario"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#003825] shadow-md hover:bg-[#E6F4EC]"
              >
                <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" />
                <span>Ver {addedCount} añadidos en el Diario</span>
              </Link>
            )}
          </div>
        </section>

        {/* Barra IA en lenguaje natural */}
        <section className="animate-fade-up-delay-1 glass-light rounded-[24px] p-5">
          <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[var(--primary)]">
            <Sparkles className="h-4 w-4" />
            <span>Entrada rápida con IA</span>
          </div>
          <form
            onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
            className="mt-3 flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              type="text"
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              placeholder="Ej: 150g pechuga de pollo a la plancha con 100g arroz cocido y ensalada"
              className="min-h-[46px] flex-1 rounded-xl border border-[var(--outline-variant)] bg-white px-4 text-[14px] text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[var(--primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={nlLoading || nlText.trim().length < 3}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[var(--primary-container)] disabled:opacity-55"
            >
              {nlLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Añadir con IA</span>
            </button>
          </form>
        </section>

        {/* Base de Alimentos completa + Open Food Facts + Escáner + Mis Recetas */}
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
        <section className="animate-fade-up-delay-3 rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-[19px] font-semibold text-[var(--on-surface)]">
                Copia de seguridad y restauración
              </h3>
              <p className="mt-0.5 text-[13px] text-[var(--on-surface-variant)]">
                Exporta o restaura tu diario completo, recetas, metas y fotos en
                formato JSON.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-4 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
              >
                <Download className="h-4 w-4 text-[var(--primary)]" />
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
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-white px-4 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
              >
                <Upload className="h-4 w-4 text-[var(--primary)]" />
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
        <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[14px] font-medium text-[var(--on-surface-variant)]">
          Cargando base de alimentos...
        </div>
      }
    >
      <AlimentosContent />
    </Suspense>
  );
}
