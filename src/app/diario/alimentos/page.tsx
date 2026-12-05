"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import FoodDatabaseSection from "@/components/diario/FoodDatabaseSection";
import BarcodeScannerModal from "@/components/diario/BarcodeScannerModal";
import CustomFoodModal from "@/components/diario/CustomFoodModal";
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

interface ExtendedFoodStore {
  favoriteFoods?: FoodItem[];
  recentFoods?: FoodItem[];
  registerRecentFood?: (food: FoodItem) => void;
  removeCustomFood?: (id: string) => void;
  toggleFavoriteFood: (foodOrId: string | FoodItem) => void;
}

function AlimentosContent() {
  const searchParams = useSearchParams();
  const store = useNutritionStore();
  const extended = store as unknown as ExtendedFoodStore;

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
  } = store;

  const [selectedMealType, setSelectedMealType] = useState<MealType>("lunch");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [customFoodOpen, setCustomFoodOpen] = useState(false);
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
    }, 3200);
  };

  const handleAddFood = (
    food: FoodItem,
    grams: number,
    mealType: MealType = selectedMealType
  ) => {
    const macros = calculateMacrosForGrams(food, grams);
    extended.registerRecentFood?.(food);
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
        imageUrl: food.imageUrl,
        source: food.barcode ? "barcode" : "search",
      },
      selectedDate
    );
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
      handleAddFood(
        created,
        created.defaultServingGrams || 100,
        selectedMealType
      );
    } else {
      showToast(`Guardado en Propios: ${created.name}`);
    }
  };

  return (
    <AppShell
      activeTab="alimentos"
      pageTitle="Alimentos"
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

      <div className="alimentos-viewport flex h-[calc(100dvh-132px)] flex-col overflow-hidden md:h-[calc(100dvh-88px)]">
        <FoodDatabaseSection
          dailyLogs={dailyLogs}
          customFoods={customFoods}
          favoriteFoodIds={favoriteFoodIds}
          favoriteFoods={extended.favoriteFoods}
          recentFoods={extended.recentFoods}
          savedRecipes={savedRecipes}
          selectedMealType={selectedMealType}
          canUseAi={canUseAi}
          onChangeMealType={setSelectedMealType}
          onAddFood={handleAddFood}
          onAddAiItems={(items, mealType) => {
            for (const item of items) {
              const grams = Math.max(1, item.grams || 100);
              const factor = 100 / grams;
              const aiFood: FoodItem = {
                id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: item.name,
                category: "otros",
                caloriesPer100g: Math.round(item.calories * factor),
                proteinPer100g: Math.round(item.protein * factor * 10) / 10,
                carbsPer100g: Math.round(item.carbs * factor * 10) / 10,
                fatPer100g: Math.round(item.fat * factor * 10) / 10,
                defaultServingGrams: grams,
                source: "ai",
              };
              extended.registerRecentFood?.(aiFood);
              addMealEntry(
                {
                  date: selectedDate,
                  mealType,
                  foodId: aiFood.id,
                  name: item.name,
                  grams,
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
            showToast(
              `IA añadió ${items.length} ${items.length === 1 ? "alimento" : "alimentos"} a ${MEAL_LABELS[mealType]}.`
            );
          }}
          onToggleFavorite={(food) => {
            extended.toggleFavoriteFood(food);
          }}
          onOpenScanner={() => setScannerOpen(true)}
          onOpenCustomFoodModal={() => setCustomFoodOpen(true)}
          onRemoveCustomFood={
            extended.removeCustomFood
              ? (foodId) => {
                  extended.removeCustomFood?.(foodId);
                  showToast("Alimento propio eliminado.");
                }
              : undefined
          }
          onLogRecipe={(recipeId, mealType) => {
            logRecipeToDay(recipeId, mealType, selectedDate);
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
