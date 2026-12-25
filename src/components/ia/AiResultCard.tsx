"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  PlusCircle,
  Scale,
  Sparkles,
  Star,
} from "lucide-react";
import type {
  AiAnalysisResult,
  AiDetectedItem,
  MealType,
} from "@/types/nutrition";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";

export type AnalyzerMode = "dish" | "natural_language" | "nutrition_label";

interface EditableItem extends AiDetectedItem {
  _key: string;
  selected: boolean;
  baseGrams: number;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  baseFiber: number;
}

interface AiResultCardProps {
  mode: AnalyzerMode;
  result: AiAnalysisResult | null;
  mealType: MealType;
  previewImageUrl?: string | null;
}

const MEAL_LABELS: Record<MealType, { es: string; en: string }> = {
  breakfast: { es: "Desayuno", en: "Breakfast" },
  lunch: { es: "Almuerzo", en: "Lunch" },
  dinner: { es: "Cena", en: "Dinner" },
  snack: { es: "Tentempié", en: "Snack" },
};

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function MacroDistributionBar({
  protein,
  carbs,
  fat,
  locale,
}: {
  protein: number;
  carbs: number;
  fat: number;
  locale: "es" | "en";
}) {
  const pKcal = Math.max(0, protein * 4);
  const cKcal = Math.max(0, carbs * 4);
  const fKcal = Math.max(0, fat * 9);
  const total = pKcal + cKcal + fKcal;

  if (total <= 0) return null;

  const pPct = Math.round((pKcal / total) * 100);
  const cPct = Math.round((cKcal / total) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-macro-protein tabular-nums">
          {locale === "en" ? "Protein" : "Prot"} {pPct}%
        </span>
        <span className="text-macro-carbs tabular-nums">Carbs {cPct}%</span>
        <span className="text-macro-fat tabular-nums">
          {locale === "en" ? "Fat" : "Grasas"} {fPct}%
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-surface-container overflow-hidden flex gap-0.5">
        <div
          className="h-full bg-macro-protein transition-all duration-300"
          style={{ width: `${pPct}%` }}
        />
        <div
          className="h-full bg-macro-carbs transition-all duration-300"
          style={{ width: `${cPct}%` }}
        />
        <div
          className="h-full bg-macro-fat transition-all duration-300"
          style={{ width: `${fPct}%` }}
        />
      </div>
    </div>
  );
}

export default function AiResultCard(props: AiResultCardProps) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  if (!props.result) {
    return (
      <section className="card-elevated bg-surface-lowest rounded-3xl p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-4 animate-fade-up-delay-1">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary block">
              {tr("Resultado del análisis", "Analysis result")}
            </span>
            <h2 className="font-display text-xl font-semibold text-on-surface">
              {tr("Listo para calcular ", "Ready to calculate ")}
              <span className="italic text-primary">macros</span>
            </h2>
          </div>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">
          {props.mode === "dish" &&
            tr(
              "Sube una foto de tu plato, escribe sus ingredientes o prueba uno de los ejemplos fotográficos. Podrás ajustar los gramos en tiempo real antes de añadirlo al diario.",
              "Upload a photo of your dish, describe its ingredients, or try the sample dish. You can adjust grams in real time before adding it to your diary."
            )}
          {props.mode === "natural_language" &&
            tr(
              "Describe lo que has comido con tus propias palabras y la IA separará cada alimento con su ración y macros listos para registrar en un toque.",
              "Describe what you ate in your own words and AI will split each food with its portion and macros ready to log in one tap."
            )}
          {props.mode === "nutrition_label" &&
            tr(
              "Fotografía la tabla nutricional de cualquier envase para extraer automáticamente los valores por 100 g y guardarlos en tus alimentos.",
              "Snap any package's nutrition label to automatically extract values per 100 g and save them to your foods."
            )}
        </p>
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="bg-surface-low rounded-2xl p-3 text-center border border-outline-variant/40">
            <span className="text-xs font-semibold text-macro-protein block">
              {tr("Proteínas", "Protein")}
            </span>
            <span className="font-display text-lg font-semibold text-on-surface-variant tabular-nums">
              -- g
            </span>
          </div>
          <div className="bg-surface-low rounded-2xl p-3 text-center border border-outline-variant/40">
            <span className="text-xs font-semibold text-macro-carbs block">
              Carbs
            </span>
            <span className="font-display text-lg font-semibold text-on-surface-variant tabular-nums">
              -- g
            </span>
          </div>
          <div className="bg-surface-low rounded-2xl p-3 text-center border border-outline-variant/40">
            <span className="text-xs font-semibold text-macro-fat block">
              {tr("Grasas", "Fat")}
            </span>
            <span className="font-display text-lg font-semibold text-on-surface-variant tabular-nums">
              -- g
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <AiResultCardPopulated
      key={`${props.mode}_${props.result.analyzedAt}_${props.result.dishName}`}
      mode={props.mode}
      result={props.result}
      mealType={props.mealType}
      previewImageUrl={props.previewImageUrl}
    />
  );
}

function AiResultCardPopulated({
  mode,
  result,
  mealType,
  previewImageUrl,
}: {
  mode: AnalyzerMode;
  result: AiAnalysisResult;
  mealType: MealType;
  previewImageUrl?: string | null;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const fatLetter = locale === "en" ? "F" : "G";
  const {
    selectedDate,
    addMealEntry,
    saveRecipe,
    addCustomFood,
    toggleFavoriteFood,
  } = useNutritionStore();

  const initialGrams = useMemo(() => {
    const sumGrams =
      result.items && result.items.length > 0
        ? result.items.reduce(
            (acc, item) => acc + (Number(item.estimatedGrams) || 0),
            0
          )
        : 300;
    return Math.max(20, Math.round(sumGrams || 300));
  }, [result]);

  const refGramsFor100 =
    result.items &&
    result.items.length === 1 &&
    result.items[0].estimatedGrams > 0
      ? result.items[0].estimatedGrams
      : initialGrams || 100;
  const factor100 = refGramsFor100 > 0 ? 100 / refGramsFor100 : 1;

  // Estado editable para modo plato
  const [dishName, setDishName] = useState(
    () => result.dishName || "Plato analizado por IA"
  );
  const [baseGrams] = useState(() => initialGrams);
  const [currentGrams, setCurrentGrams] = useState(() => initialGrams);

  // Estado editable para modo lenguaje natural (múltiples ítems)
  const [nlItems, setNlItems] = useState<EditableItem[]>(() =>
    (result.items || []).map((item, i) => {
      const g = Math.max(1, Math.round(Number(item.estimatedGrams) || 100));
      return {
        ...item,
        _key: `${i}_${item.name}`,
        selected: true,
        estimatedGrams: g,
        baseGrams: g,
        baseCalories: Number(item.calories) || 0,
        baseProtein: Number(item.protein) || 0,
        baseCarbs: Number(item.carbs) || 0,
        baseFat: Number(item.fat) || 0,
        baseFiber: Number(item.fiber) || 0,
      };
    })
  );

  // Estado editable para modo etiqueta nutricional (por 100g + ración)
  const [labelName, setLabelName] = useState(
    () => result.dishName || "Producto de etiqueta"
  );
  const [kcal100, setKcal100] = useState(() =>
    Math.round((Number(result.totalCalories) || 0) * factor100)
  );
  const [prot100, setProt100] = useState(() =>
    round1((Number(result.totalProtein) || 0) * factor100)
  );
  const [carbs100, setCarbs100] = useState(() =>
    round1((Number(result.totalCarbs) || 0) * factor100)
  );
  const [fat100, setFat100] = useState(() =>
    round1((Number(result.totalFat) || 0) * factor100)
  );
  const [fiber100] = useState(() =>
    round1((Number(result.totalFiber) || 0) * factor100)
  );
  const [labelServingGrams, setLabelServingGrams] = useState(100);

  const [savedToDiary, setSavedToDiary] = useState(false);
  const [savedAsFavorite, setSavedAsFavorite] = useState(false);
  const [savedToFoods, setSavedToFoods] = useState(false);

  // Cálculos proporcionales en tiempo real para modo plato
  const dishScaled = useMemo(() => {
    const ratio = baseGrams > 0 ? Math.max(0.05, currentGrams / baseGrams) : 1;
    return {
      ratio,
      calories: Math.round((Number(result.totalCalories) || 0) * ratio),
      protein: round1((Number(result.totalProtein) || 0) * ratio),
      carbs: round1((Number(result.totalCarbs) || 0) * ratio),
      fat: round1((Number(result.totalFat) || 0) * ratio),
      fiber: round1((Number(result.totalFiber) || 0) * ratio),
    };
  }, [result, baseGrams, currentGrams]);

  // Totales para modo lenguaje natural
  const nlTotals = useMemo(() => {
    const active = nlItems.filter((i) => i.selected);
    return active.reduce(
      (acc, item) => ({
        count: acc.count + 1,
        grams: acc.grams + item.estimatedGrams,
        calories: acc.calories + item.calories,
        protein: round1(acc.protein + item.protein),
        carbs: round1(acc.carbs + item.carbs),
        fat: round1(acc.fat + item.fat),
      }),
      { count: 0, grams: 0, calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [nlItems]);

  // Cálculos para modo etiqueta nutricional según ración
  const labelServingMacros = useMemo(() => {
    const f = Math.max(1, labelServingGrams) / 100;
    return {
      calories: Math.round(kcal100 * f),
      protein: round1(prot100 * f),
      carbs: round1(carbs100 * f),
      fat: round1(fat100 * f),
      fiber: round1(fiber100 * f),
    };
  }, [kcal100, prot100, carbs100, fat100, fiber100, labelServingGrams]);

  function updateNlItemGrams(key: string, nextGrams: number) {
    const safeGrams = Math.max(1, Math.min(3000, Math.round(nextGrams) || 1));
    setNlItems((prev) =>
      prev.map((item) => {
        if (item._key !== key) return item;
        const ratio = item.baseGrams > 0 ? safeGrams / item.baseGrams : 1;
        return {
          ...item,
          estimatedGrams: safeGrams,
          calories: Math.round(item.baseCalories * ratio),
          protein: round1(item.baseProtein * ratio),
          carbs: round1(item.baseCarbs * ratio),
          fat: round1(item.baseFat * ratio),
          fiber: round1(item.baseFiber * ratio),
        };
      })
    );
  }

  function toggleNlItem(key: string) {
    setNlItems((prev) =>
      prev.map((item) =>
        item._key === key ? { ...item, selected: !item.selected } : item
      )
    );
  }

  function handleAddDishToDiary() {
    addMealEntry(
      {
        date: selectedDate,
        mealType,
        name: dishName.trim() || result.dishName,
        grams: Math.max(1, Math.round(currentGrams)),
        calories: dishScaled.calories,
        protein: dishScaled.protein,
        carbs: dishScaled.carbs,
        fat: dishScaled.fat,
        fiber: dishScaled.fiber,
        imageUrl: previewImageUrl || undefined,
        notes: result.summary,
        source: "ai",
      },
      selectedDate
    );
    setSavedToDiary(true);
  }

  function handleSaveDishFavorite() {
    const ingredients =
      result.items && result.items.length > 0
        ? result.items.map((item) => ({
            name: item.name,
            grams: Math.max(1, Math.round(item.estimatedGrams * dishScaled.ratio)),
            calories: Math.round(item.calories * dishScaled.ratio),
            protein: round1(item.protein * dishScaled.ratio),
            carbs: round1(item.carbs * dishScaled.ratio),
            fat: round1(item.fat * dishScaled.ratio),
          }))
        : [
            {
              name: dishName.trim() || result.dishName,
              grams: Math.max(1, Math.round(currentGrams)),
              calories: dishScaled.calories,
              protein: dishScaled.protein,
              carbs: dishScaled.carbs,
              fat: dishScaled.fat,
            },
          ];

    saveRecipe({
      name: dishName.trim() || result.dishName,
      mealType,
      servings: 1,
      ingredients,
      totalCalories: dishScaled.calories,
      totalProtein: dishScaled.protein,
      totalCarbs: dishScaled.carbs,
      totalFat: dishScaled.fat,
      imageUrl: previewImageUrl || undefined,
      isFavorite: true,
    });
    setSavedAsFavorite(true);
  }

  function handleAddNlItemsToDiary() {
    const active = nlItems.filter((i) => i.selected);
    if (active.length === 0) return;
    for (const item of active) {
      addMealEntry(
        {
          date: selectedDate,
          mealType,
          name: item.name,
          grams: item.estimatedGrams,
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
    setSavedToDiary(true);
  }

  function handleSaveLabelToFoods() {
    const created = addCustomFood({
      name: labelName.trim() || "Producto escaneado",
      category: "platos_preparados",
      caloriesPer100g: Math.max(0, kcal100),
      proteinPer100g: Math.max(0, prot100),
      carbsPer100g: Math.max(0, carbs100),
      fatPer100g: Math.max(0, fat100),
      fiberPer100g: Math.max(0, fiber100),
      defaultServingGrams: Math.max(1, labelServingGrams),
      servingLabel: `${Math.max(1, labelServingGrams)} g`,
      source: "ai",
    });
    toggleFavoriteFood(created.id);
    setSavedToFoods(true);
  }

  function handleAddLabelToDiary() {
    addMealEntry(
      {
        date: selectedDate,
        mealType,
        name: labelName.trim() || "Producto de etiqueta",
        grams: Math.max(1, labelServingGrams),
        calories: labelServingMacros.calories,
        protein: labelServingMacros.protein,
        carbs: labelServingMacros.carbs,
        fat: labelServingMacros.fat,
        fiber: labelServingMacros.fiber,
        source: "ai",
      },
      selectedDate
    );
    setSavedToDiary(true);
  }

  return (
    <section
      aria-live="polite"
      className="bg-surface-lowest rounded-3xl p-6 border border-primary/25 shadow-botanical-elevated flex flex-col gap-5 animate-fade-up"
    >
      {/* Cabecera común */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              {mode === "nutrition_label"
                ? tr("Etiqueta extraída (por 100 g)", "Extracted label (per 100 g)")
                : mode === "natural_language"
                  ? tr("Desglose detectado", "Detected breakdown")
                  : tr("Resultado estimado", "Estimated result")}
            </span>
            {result.confidence && (
              <span className="px-2.5 py-0.5 rounded-full bg-surface-low text-on-surface-variant text-xs font-medium">
                {tr("Confianza", "Confidence")}{" "}
                {result.confidence === "alta"
                  ? tr("alta", "high")
                  : result.confidence === "baja"
                    ? tr("baja", "low")
                    : tr("media", "medium")}
              </span>
            )}
          </div>

          {mode === "dish" ? (
            <input
              type="text"
              aria-label={tr("Nombre del plato", "Dish name")}
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              className="mt-1 w-full font-display text-xl font-semibold text-on-surface bg-transparent border-b border-transparent hover:border-outline-variant focus:border-primary focus:outline-none pb-0.5"
            />
          ) : mode === "nutrition_label" ? (
            <input
              type="text"
              aria-label={tr("Nombre del producto", "Product name")}
              value={labelName}
              onChange={(e) => setLabelName(e.target.value)}
              className="mt-1 w-full font-display text-xl font-semibold text-on-surface bg-transparent border-b border-transparent hover:border-outline-variant focus:border-primary focus:outline-none pb-0.5"
            />
          ) : (
            <h2 className="mt-1 font-display text-xl font-semibold text-on-surface">
              {result.dishName || tr("Comida interpretada", "Parsed meal")}
            </h2>
          )}
        </div>

        <span className="px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-semibold shrink-0">
          {locale === "en" ? MEAL_LABELS[mealType].en : MEAL_LABELS[mealType].es}
        </span>
      </div>

      {result.summary && (
        <p className="text-sm text-on-surface-variant leading-relaxed">
          {result.summary}
        </p>
      )}

      {/* MODO 1: ANALIZAR PLATO */}
      {mode === "dish" && (
        <>
          {/* Ajuste de peso en gramos en tiempo real */}
          <div className="bg-surface-low rounded-2xl p-4 border border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold text-on-surface">
                {tr("Peso estimado del plato", "Estimated dish weight")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={tr("Restar 25 gramos", "Subtract 25 grams")}
                onClick={() => setCurrentGrams((g) => Math.max(25, g - 25))}
                className="w-10 h-10 rounded-xl bg-surface-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={3000}
                  step={5}
                  aria-label={tr("Peso en gramos", "Weight in grams")}
                  value={currentGrams}
                  onChange={(e) =>
                    setCurrentGrams(Math.max(10, Number(e.target.value) || 10))
                  }
                  className="w-24 text-center font-mono text-sm font-semibold tabular-nums rounded-xl bg-surface-lowest border border-outline-variant py-2 pr-6 pl-2 text-on-surface focus:border-primary focus:outline-none"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant pointer-events-none">
                  g
                </span>
              </div>
              <button
                type="button"
                aria-label={tr("Sumar 25 gramos", "Add 25 grams")}
                onClick={() => setCurrentGrams((g) => Math.min(3000, g + 25))}
                className="w-10 h-10 rounded-xl bg-surface-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4 Tarjetas de Macros en Fraunces (Terracota #914847 en grasas) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-surface-low rounded-2xl p-4 border border-outline-variant/40">
              <span className="text-xs font-medium text-on-surface-variant block">
                {tr("Proteínas", "Protein")}
              </span>
              <span className="font-display text-xl sm:text-2xl font-semibold text-macro-protein tabular-nums">
                {dishScaled.protein}
                <span className="text-base font-normal ml-0.5">g</span>
              </span>
            </div>
            <div className="bg-surface-low rounded-2xl p-4 border border-outline-variant/40">
              <span className="text-xs font-medium text-on-surface-variant block">
                {tr("Carbohidratos", "Carbs")}
              </span>
              <span className="font-display text-xl sm:text-2xl font-semibold text-macro-carbs tabular-nums">
                {dishScaled.carbs}
                <span className="text-base font-normal ml-0.5">g</span>
              </span>
            </div>
            <div className="bg-surface-low rounded-2xl p-4 border border-outline-variant/40">
              <span className="text-xs font-medium text-on-surface-variant block">
                {tr("Grasas", "Fat")}
              </span>
              <span className="font-display text-xl sm:text-2xl font-semibold text-macro-fat tabular-nums">
                {dishScaled.fat}
                <span className="text-base font-normal ml-0.5">g</span>
              </span>
            </div>
            <div className="bg-primary-soft rounded-2xl p-4 border border-primary/20">
              <span className="text-xs font-medium text-on-primary-soft block">
                {tr("Calorías totales", "Total calories")}
              </span>
              <span className="font-display text-xl sm:text-2xl font-semibold text-primary tabular-nums">
                {dishScaled.calories}
                <span className="text-sm font-normal ml-1">kcal</span>
              </span>
            </div>
          </div>

          {/* Barra visual de proporción de macros */}
          <MacroDistributionBar
            protein={dishScaled.protein}
            carbs={dishScaled.carbs}
            fat={dishScaled.fat}
            locale={locale}
          />

          {/* Desglose por ingrediente */}
          {result.items && result.items.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                {tr("Desglose por ingrediente", "Ingredient breakdown")} ({result.items.length})
              </h3>
              <ul className="flex flex-col gap-1.5">
                {result.items.map((item, idx) => {
                  const g = Math.max(
                    1,
                    Math.round((item.estimatedGrams || 0) * dishScaled.ratio)
                  );
                  const k = Math.round((item.calories || 0) * dishScaled.ratio);
                  const p = round1((item.protein || 0) * dishScaled.ratio);
                  const c = round1((item.carbs || 0) * dishScaled.ratio);
                  const f = round1((item.fat || 0) * dishScaled.ratio);
                  return (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between gap-2 bg-surface-low/80 rounded-xl px-3.5 py-2.5 text-xs border border-outline-variant/40"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-on-surface block truncate">
                          {item.name}
                        </span>
                        <span className="text-on-surface-variant font-mono tabular-nums">
                          {g} g · P {p}g · C {c}g · {fatLetter} {f}g
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-primary tabular-nums shrink-0">
                        {k} kcal
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Consejos de salud */}
          {result.healthTips && result.healthTips.length > 0 && (
            <div className="bg-primary-soft/60 rounded-2xl p-3.5 border border-primary/15 text-xs text-on-primary-soft flex flex-col gap-1">
              <span className="font-semibold">{tr("Nota nutricional", "Nutrition note")}</span>
              <p>{result.healthTips[0]}</p>
            </div>
          )}

          {/* Acciones */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleSaveDishFavorite}
              className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border font-semibold text-sm transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                savedAsFavorite
                  ? "bg-accent-container text-on-accent-container border-accent/30"
                  : "bg-surface-low text-on-surface border-outline-variant hover:bg-surface-container"
              }`}
            >
              {savedAsFavorite ? (
                <Check className="w-4 h-4 text-accent" aria-hidden="true" />
              ) : (
                <Star className="w-4 h-4 text-accent" aria-hidden="true" />
              )}
              <span>
                {savedAsFavorite ? tr("Guardado", "Saved") : tr("Favorito", "Favorite")}
              </span>
            </button>
            <button
              type="button"
              onClick={handleAddDishToDiary}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] cursor-pointer"
            >
              {savedToDiary ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {savedToDiary
                  ? tr("Añadido al diario", "Added to diary")
                  : tr("Añadir al diario", "Add to diary")}
              </span>
            </button>
          </div>
        </>
      )}

      {/* MODO 2: LENGUAJE NATURAL (MÚLTIPLES ÍTEMS) */}
      {mode === "natural_language" && (
        <>
          <div className="flex flex-col gap-2">
            {nlItems.map((item) => (
              <div
                key={item._key}
                className={`rounded-2xl p-3.5 border transition-colors ${
                  item.selected
                    ? "bg-surface-low border-primary/25"
                    : "bg-surface-low/40 border-outline-variant/40 opacity-60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => toggleNlItem(item._key)}
                      className="w-4 h-4 rounded accent-[#005036] cursor-pointer shrink-0"
                    />
                    <span className="font-semibold text-sm text-on-surface truncate">
                      {item.name}
                    </span>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={1}
                      max={3000}
                      aria-label={tr(`Gramos de ${item.name}`, `Grams of ${item.name}`)}
                      value={item.estimatedGrams}
                      onChange={(e) =>
                        updateNlItemGrams(item._key, Number(e.target.value))
                      }
                      className="w-16 text-right font-mono text-xs font-semibold tabular-nums rounded-lg bg-surface-lowest border border-outline-variant px-2 py-1 text-on-surface"
                    />
                    <span className="text-xs text-on-surface-variant">g</span>
                  </div>
                </div>
                <div className="mt-2 pl-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                  <span className="font-semibold text-primary">
                    {item.calories} kcal
                  </span>
                  <span className="text-macro-protein">P {item.protein}g</span>
                  <span className="text-macro-carbs">C {item.carbs}g</span>
                  <span className="text-macro-fat">
                    {fatLetter} {item.fat}g
                  </span>
                </div>
              </div>
            ))}
          </div>

          <MacroDistributionBar
            protein={nlTotals.protein}
            carbs={nlTotals.carbs}
            fat={nlTotals.fat}
            locale={locale}
          />

          <div className="bg-primary-soft/75 rounded-2xl p-4 flex items-center justify-between gap-2 border border-primary/15">
            <div>
              <span className="text-xs font-semibold text-on-primary-soft block">
                {tr("Total seleccionado", "Selected total")} ({nlTotals.count}{" "}
                {nlTotals.count === 1
                  ? tr("ítem", "item")
                  : tr("ítems", "items")}
                )
              </span>
              <span className="text-xs font-mono tabular-nums text-on-surface-variant">
                P {nlTotals.protein}g · C {nlTotals.carbs}g · {fatLetter} {nlTotals.fat}g
              </span>
            </div>
            <span className="font-display text-2xl font-semibold text-primary tabular-nums">
              {nlTotals.calories} kcal
            </span>
          </div>

          <button
            type="button"
            disabled={nlTotals.count === 0}
            onClick={handleAddNlItemsToDiary}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {savedToDiary ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {savedToDiary
                ? tr("Ítems añadidos al diario", "Items added to diary")
                : tr(
                    `Añadir ${nlTotals.count} ítems al diario`,
                    `Add ${nlTotals.count} items to diary`
                  )}
            </span>
          </button>
        </>
      )}

      {/* MODO 3: ETIQUETA NUTRICIONAL (VALORES POR 100G) */}
      {mode === "nutrition_label" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="bg-surface-low rounded-2xl p-3.5 border border-outline-variant/40 flex flex-col gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {tr("Calorías / 100 g", "Calories / 100 g")}
              </span>
              <input
                type="number"
                min={0}
                value={kcal100}
                onChange={(e) =>
                  setKcal100(Math.max(0, Number(e.target.value) || 0))
                }
                className="font-display text-2xl font-semibold text-primary tabular-nums bg-transparent focus:outline-none"
              />
            </label>
            <label className="bg-surface-low rounded-2xl p-3.5 border border-outline-variant/40 flex flex-col gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {tr("Proteínas / 100 g", "Protein / 100 g")}
              </span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={prot100}
                onChange={(e) =>
                  setProt100(Math.max(0, Number(e.target.value) || 0))
                }
                className="font-display text-2xl font-semibold text-macro-protein tabular-nums bg-transparent focus:outline-none"
              />
            </label>
            <label className="bg-surface-low rounded-2xl p-3.5 border border-outline-variant/40 flex flex-col gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {tr("Carbohidratos / 100 g", "Carbs / 100 g")}
              </span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={carbs100}
                onChange={(e) =>
                  setCarbs100(Math.max(0, Number(e.target.value) || 0))
                }
                className="font-display text-2xl font-semibold text-macro-carbs tabular-nums bg-transparent focus:outline-none"
              />
            </label>
            <label className="bg-surface-low rounded-2xl p-3.5 border border-outline-variant/40 flex flex-col gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {tr("Grasas / 100 g", "Fat / 100 g")}
              </span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={fat100}
                onChange={(e) =>
                  setFat100(Math.max(0, Number(e.target.value) || 0))
                }
                className="font-display text-2xl font-semibold text-macro-fat tabular-nums bg-transparent focus:outline-none"
              />
            </label>
          </div>

          <MacroDistributionBar
            protein={prot100}
            carbs={carbs100}
            fat={fat100}
            locale={locale}
          />

          <div className="bg-primary-soft/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-primary/15">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-on-primary-soft">
                {tr("Tu ración a registrar", "Serving to log")}
              </span>
              <span className="text-xs font-mono tabular-nums text-on-surface-variant">
                {labelServingMacros.calories} kcal · P {labelServingMacros.protein}g · C{" "}
                {labelServingMacros.carbs}g · {fatLetter} {labelServingMacros.fat}g
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={2000}
                aria-label={tr("Ración en gramos", "Serving in grams")}
                value={labelServingGrams}
                onChange={(e) =>
                  setLabelServingGrams(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-20 text-right font-mono text-sm font-semibold tabular-nums rounded-lg bg-surface-lowest border border-outline-variant px-2.5 py-1.5 text-on-surface"
              />
              <span className="text-xs font-medium text-on-surface-variant">g</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleSaveLabelToFoods}
              className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border font-semibold text-sm transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                savedToFoods
                  ? "bg-primary-soft text-on-primary-soft border-primary/25"
                  : "bg-surface-low text-on-surface border-outline-variant hover:bg-surface-container"
              }`}
            >
              {savedToFoods ? (
                <Check className="w-4 h-4 text-primary" aria-hidden="true" />
              ) : (
                <BookmarkPlus className="w-4 h-4 text-primary" aria-hidden="true" />
              )}
              <span>
                {savedToFoods
                  ? tr("En tus alimentos", "In your foods")
                  : tr("Guardar alimento", "Save food")}
              </span>
            </button>
            <button
              type="button"
              onClick={handleAddLabelToDiary}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] cursor-pointer"
            >
              {savedToDiary ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {savedToDiary
                  ? tr("Añadido al diario", "Added to diary")
                  : tr("Añadir al diario", "Add to diary")}
              </span>
            </button>
          </div>
        </>
      )}

      {savedToDiary && (
        <div className="flex items-center justify-between gap-2 bg-primary-soft rounded-xl px-4 py-2.5 text-xs font-medium text-on-primary-soft border border-primary/15">
          <span>
            {tr(
              `Registrado correctamente en tu diario (${selectedDate}).`,
              `Successfully logged in your diary (${selectedDate}).`
            )}
          </span>
          <Link
            href="/diario"
            className="font-semibold underline underline-offset-2 text-primary shrink-0"
          >
            {tr("Ver en Diario →", "View in Diary →")}
          </Link>
        </div>
      )}
    </section>
  );
}
