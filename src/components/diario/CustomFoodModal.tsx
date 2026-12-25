"use client";

import React, { useEffect, useState } from "react";
import { X, Plus, Check } from "lucide-react";
import type { FoodItem, MealType } from "@/types/nutrition";
import { useI18n } from "@/lib/i18n";

interface CustomFoodModalProps {
  open: boolean;
  onClose: () => void;
  selectedMealType: MealType;
  onCreateCustomFood: (
    food: Omit<FoodItem, "id" | "isCustom">,
    addNowToMeal: boolean
  ) => void;
}

export default function CustomFoodModal({
  open,
  onClose,
  selectedMealType,
  onCreateCustomFood,
}: CustomFoodModalProps) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const mealLabel =
    selectedMealType === "breakfast"
      ? tr("Desayuno", "Breakfast")
      : selectedMealType === "lunch"
        ? tr("Almuerzo", "Lunch")
        : selectedMealType === "dinner"
          ? tr("Cena", "Dinner")
          : tr("Tentempié", "Snacks");

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [servingGrams, setServingGrams] = useState("100");
  const [addNow, setAddNow] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setBrand("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setServingGrams("100");
    setAddNow(true);
    setError(null);
  }, [open]);

  if (!open) return null;

  const parseNum = (v: string) => {
    const n = Number(v.replace(",", ".").trim());
    return Number.isFinite(n) ? n : NaN;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError(
        tr(
          "Escribe el nombre del alimento (mínimo 2 letras).",
          "Enter the food name (at least 2 characters)."
        )
      );
      return;
    }

    const kcal = parseNum(calories);
    const prot = parseNum(protein);
    const carb = parseNum(carbs);
    const fats = parseNum(fat);
    const serving = parseNum(servingGrams);

    if (Number.isNaN(kcal) || kcal < 0 || kcal > 1000) {
      setError(
        tr(
          "Indica unas calorías por 100g válidas (0 a 1000).",
          "Enter valid calories per 100g (0 to 1000)."
        )
      );
      return;
    }
    if (Number.isNaN(prot) || prot < 0 || prot > 100) {
      setError(
        tr(
          "Indica proteínas por 100g válidas (0 a 100).",
          "Enter valid protein per 100g (0 to 100)."
        )
      );
      return;
    }
    if (Number.isNaN(carb) || carb < 0 || carb > 100) {
      setError(
        tr(
          "Indica carbohidratos por 100g válidos (0 a 100).",
          "Enter valid carbs per 100g (0 to 100)."
        )
      );
      return;
    }
    if (Number.isNaN(fats) || fats < 0 || fats > 100) {
      setError(
        tr(
          "Indica grasas por 100g válidas (0 a 100).",
          "Enter valid fat per 100g (0 to 100)."
        )
      );
      return;
    }

    const safeServing =
      !Number.isNaN(serving) && serving >= 5 && serving <= 2000
        ? Math.round(serving)
        : 100;

    onCreateCustomFood(
      {
        name: cleanName,
        brand: brand.trim() || undefined,
        category: "otros",
        caloriesPer100g: Math.round(kcal),
        proteinPer100g: Math.round(prot * 10) / 10,
        carbsPer100g: Math.round(carb * 10) / 10,
        fatPer100g: Math.round(fats * 10) / 10,
        defaultServingGrams: safeServing,
        servingLabel: `Ración (${safeServing}g)`,
      },
      addNow
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181D1A]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-food-modal-title"
    >
      <div className="animate-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[var(--outline-variant)] bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="custom-food-modal-title"
              className="font-display text-base sm:text-lg font-bold text-[var(--on-surface)]"
            >
              {tr("Crear alimento propio", "Create custom food")}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--on-surface-variant)]">
              {tr(
                "Introduce los valores por 100g. Se guardará en tu lista «Propios».",
                "Enter values per 100g. It will be saved under your «Custom» tab."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Cerrar modal", "Close modal")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="cf-name"
              className="mb-1 block text-sm font-bold text-[var(--on-surface)]"
            >
              {tr("Nombre del alimento *", "Food name *")}
            </label>
            <input
              id="cf-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr(
                "Ej: Tortitas de avena caseras",
                "e.g. Homemade oat pancakes"
              )}
              className="min-h-[46px] w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3.5 text-base text-[var(--on-surface)] focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
            />
          </div>

          <div>
            <label
              htmlFor="cf-brand"
              className="mb-1 block text-sm font-semibold text-[var(--on-surface-variant)]"
            >
              {tr("Marca (opcional)", "Brand (optional)")}
            </label>
            <input
              id="cf-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder={tr("Ej: Casero, Hacendado...", "e.g. Homemade, Trader Joe's...")}
              className="min-h-[46px] w-full rounded-xl border-2 border-[var(--outline-variant)] bg-white px-3.5 text-base text-[var(--on-surface)] focus:border-[#005036] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cf-kcal"
                className="mb-1 block text-sm font-bold text-[var(--on-surface)]"
              >
                {tr("Calorías / 100g *", "Calories / 100g *")}
              </label>
              <input
                id="cf-kcal"
                type="text"
                inputMode="decimal"
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder={tr("Ej: 215", "e.g. 215")}
                className="min-h-[46px] w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3.5 font-mono text-base font-semibold tabular-nums focus:border-[#005036] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cf-serving"
                className="mb-1 block text-sm font-semibold text-[var(--on-surface-variant)]"
              >
                {tr("Ración típica (g)", "Typical serving (g)")}
              </label>
              <input
                id="cf-serving"
                type="number"
                min={5}
                max={2000}
                value={servingGrams}
                onChange={(e) => setServingGrams(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border-2 border-[var(--outline-variant)] bg-white px-3.5 font-mono text-base font-semibold tabular-nums focus:border-[#005036] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="cf-prot"
                className="mb-1 block text-xs font-bold text-[#0F766E] sm:text-sm"
              >
                {tr("Prot / 100g *", "Prot / 100g *")}
              </label>
              <input
                id="cf-prot"
                type="text"
                inputMode="decimal"
                required
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="12"
                className="min-h-[46px] w-full rounded-xl border-2 border-[#0F766E]/30 bg-white px-3 font-mono text-base font-semibold tabular-nums focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cf-carbs"
                className="mb-1 block text-xs font-bold text-[#B45309] sm:text-sm"
              >
                {tr("Carbos / 100g *", "Carbs / 100g *")}
              </label>
              <input
                id="cf-carbs"
                type="text"
                inputMode="decimal"
                required
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="28"
                className="min-h-[46px] w-full rounded-xl border-2 border-[#B45309]/30 bg-white px-3 font-mono text-base font-semibold tabular-nums focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cf-fat"
                className="mb-1 block text-xs font-bold text-[#914847] sm:text-sm"
              >
                {tr("Grasas / 100g *", "Fat / 100g *")}
              </label>
              <input
                id="cf-fat"
                type="text"
                inputMode="decimal"
                required
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="6"
                className="min-h-[46px] w-full rounded-xl border-2 border-[#914847]/30 bg-white px-3 font-mono text-base font-semibold tabular-nums focus:border-[#914847] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#005036]/20 bg-[#E6F4EC]/50 px-3.5 py-3 text-sm font-semibold text-[#003825]">
            <input
              type="checkbox"
              checked={addNow}
              onChange={(e) => setAddNow(e.target.checked)}
              className="h-5 w-5 accent-[#005036]"
            />
            <span>
              {tr(
                `Añadir también ahora a ${mealLabel}`,
                `Also add now to ${mealLabel}`
              )}
            </span>
          </label>

          {error && (
            <p className="rounded-xl bg-[#FFDAD6] px-3.5 py-2.5 text-sm font-semibold text-[#93000A]">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-[var(--outline-variant)] px-4 text-sm font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
            >
              {tr("Cancelar", "Cancel")}
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#005036] px-5 text-base font-bold text-white hover:bg-[#186A4B]"
            >
              {addNow ? (
                <Plus className="h-4 w-4" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>
                {addNow
                  ? tr("Guardar y añadir", "Save & add")
                  : tr("Guardar alimento propio", "Save custom food")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
