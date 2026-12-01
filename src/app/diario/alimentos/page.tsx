"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import AppShell from "@/components/AppShell";
import FoodDatabaseSection from "@/components/diario/FoodDatabaseSection";
import BarcodeScannerModal from "@/components/diario/BarcodeScannerModal";
import CustomFoodModal from "@/components/diario/CustomFoodModal";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { useNutritionStore } from "@/lib/store";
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
  snack: "Tentempié",
};

function AlimentosContent() {
  const searchParams = useSearchParams();
  const store = useNutritionStore();
  const {
    selectedDate,
    dailyLogs,
    customFoods,
    favoriteFoodIds,
    savedRecipes,
    canUseAi,
    incrementAiUsage,
    addMealEntry,
    addCustomFood,
    deleteRecipe,
    logRecipeToDay,
    toggleFavoriteFood,
  } = store;

  const removeCustomFood = (
    store as { removeCustomFood?: (id: string) => void }
  ).removeCustomFood;

  const [selectedMealType, setSelectedMealType] = useState<MealType>("lunch");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [customFoodOpen, setCustomFoodOpen] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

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
    showToast(
      `Añadido a ${MEAL_LABELS[mealType]}: ${food.name} (+${macros.calories} kcal)`
    );
  };

  const handleCreateCustomFood = (
    foodInput: Omit<FoodItem, "id" | "isCustom">,
    addNowToMeal: boolean
  ) => {
    const created = addCustomFood(foodInput);
    if (addNowToMeal) {
      handleAddFood(created, created.defaultServingGrams || 100, selectedMealType);
    } else {
      showToast(`Guardado en Propios: ${created.name}`);
    }
  };

  return (
    <AppShell
      activeTab="alimentos"
      pageTitle="Añadir comida"
      pageSubtitle="Base española, catálogo online, escáner y alimentos propios"
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-sm font-semibold text-[var(--inverse-on-surface)] shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <div className="space-y-3 md:space-y-5">
        {/* Encabezado ultracompacto de 1 línea en móvil (< md) */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <Link
            href="/diario"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-white px-3 text-xs font-bold text-[#005036]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Diario</span>
          </Link>

          <p className="text-sm font-bold text-[var(--on-surface)]">
            Añadir a{" "}
            <span className="text-[#005036]">
              {MEAL_LABELS[selectedMealType]}
            </span>
          </p>

          {addedCount > 0 ? (
            <Link
              href="/diario"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#005036] px-3 text-xs font-bold text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>+{addedCount}</span>
            </Link>
          ) : (
            <span className="w-12" />
          )}
        </div>

        {/* Banner fotográfico solo visible en escritorio (md:+) */}
        <section className="animate-fade-up relative hidden overflow-hidden rounded-[26px] bg-[#00291B] text-white shadow-xl md:block">
          <img
            src="/images/dish-chicken-med.png"
            alt="Alimentos frescos mediterráneos"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-40 w-40 text-white/15" />

          <div className="relative z-10 flex items-end justify-between gap-4 p-7">
            <div className="space-y-2">
              <Link
                href="/diario"
                className="glass-dark inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-emerald-100 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver al Diario</span>
              </Link>
              <h2 className="font-display text-[34px] font-semibold leading-tight">
                Añade alimentos a{" "}
                <span className="italic text-[#C8E7D4]">
                  {MEAL_LABELS[selectedMealType]}
                </span>
              </h2>
            </div>

            {addedCount > 0 && (
              <Link
                href="/diario"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#003825] shadow-md hover:bg-[#E6F4EC]"
              >
                <CheckCircle2 className="h-4 w-4 text-[#005036]" />
                <span>Ver {addedCount} añadidos en el Diario</span>
              </Link>
            )}
          </div>
        </section>

        {/* Buscador compacto + filtros + listado inmediato */}
        <FoodDatabaseSection
          dailyLogs={dailyLogs}
          customFoods={customFoods}
          favoriteFoodIds={favoriteFoodIds}
          savedRecipes={savedRecipes}
          selectedMealType={selectedMealType}
          canUseAi={canUseAi}
          onChangeMealType={setSelectedMealType}
          onAddFood={handleAddFood}
          onAddAiItems={(items, mealType) => {
            for (const item of items) {
              addMealEntry(
                {
                  date: selectedDate,
                  mealType,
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
            showToast(
              `IA añadió ${items.length} ${items.length === 1 ? "alimento" : "alimentos"} a ${MEAL_LABELS[mealType]}.`
            );
          }}
          onToggleFavorite={toggleFavoriteFood}
          onOpenScanner={() => setScannerOpen(true)}
          onOpenCustomFoodModal={() => setCustomFoodOpen(true)}
          onRemoveCustomFood={
            removeCustomFood
              ? (foodId) => {
                  removeCustomFood(foodId);
                  showToast("Alimento propio eliminado.");
                }
              : undefined
          }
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

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSelectFood={(food, grams) =>
          handleAddFood(food, grams, selectedMealType)
        }
      />

      <CustomFoodModal
        open={customFoodOpen}
        onClose={() => setCustomFoodOpen(false)}
        selectedMealType={selectedMealType}
        onCreateCustomFood={handleCreateCustomFood}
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
