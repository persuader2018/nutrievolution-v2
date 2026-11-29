"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Globe,
  ScanBarcode,
  Star,
  Plus,
  Bookmark,
  Trash2,
  Loader2,
  UtensilsCrossed,
} from "lucide-react";
import type {
  DailyLog,
  FoodCategory,
  FoodItem,
  MealType,
  SavedRecipe,
} from "@/types/nutrition";
import {
  FOOD_CATEGORY_LABELS,
  SPANISH_FOODS,
  SPANISH_FOOD_TAGS,
  normalizeSearchText,
} from "@/data/spanish-foods";
import { calculateMacrosForGrams } from "@/lib/metabolic";

type CategoryFilter =
  | "recientes"
  | "todos"
  | "frutas"
  | "verduras"
  | "carnes"
  | "pescados"
  | "huevos_lacteos"
  | "legumbres_cereales"
  | "grasas_supl"
  | "platos_preparados";

const CATEGORY_CHIPS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "recientes", label: "Recientes" },
  { id: "todos", label: "Todos" },
  { id: "frutas", label: "Frutas" },
  { id: "verduras", label: "Verduras" },
  { id: "carnes", label: "Carnes" },
  { id: "pescados", label: "Pescados" },
  { id: "huevos_lacteos", label: "Huevos/Lácteos" },
  { id: "legumbres_cereales", label: "Legumbres/Cereales" },
  { id: "grasas_supl", label: "Grasas/Supl" },
  { id: "platos_preparados", label: "Platos Preparados" },
];

const MEAL_OPTIONS: Array<{ value: MealType; label: string }> = [
  { value: "breakfast", label: "Desayuno" },
  { value: "lunch", label: "Almuerzo" },
  { value: "dinner", label: "Cena" },
  { value: "snack", label: "Tentempié / Otros" },
];

interface FoodDatabaseSectionProps {
  dailyLogs: Record<string, DailyLog>;
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  savedRecipes: SavedRecipe[];
  selectedMealType: MealType;
  onChangeMealType: (meal: MealType) => void;
  onAddFood: (food: FoodItem, grams: number, mealType: MealType) => void;
  onToggleFavorite: (foodId: string) => void;
  onOpenScanner: () => void;
  onLogRecipe: (recipeId: string, mealType: MealType) => void;
  onDeleteRecipe: (recipeId: string) => void;
}

export default function FoodDatabaseSection({
  dailyLogs,
  customFoods,
  favoriteFoodIds,
  savedRecipes,
  selectedMealType,
  onChangeMealType,
  onAddFood,
  onToggleFavorite,
  onOpenScanner,
  onLogRecipe,
  onDeleteRecipe,
}: FoodDatabaseSectionProps) {
  const [subTab, setSubTab] = useState<"foods" | "recipes">("foods");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("todos");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [measureMode, setMeasureMode] = useState<"grams" | "units">("grams");
  const [gramsInput, setGramsInput] = useState("100");
  const [unitsInput, setUnitsInput] = useState("1");

  const [onlineResults, setOnlineResults] = useState<FoodItem[] | null>(null);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineMsg, setOnlineMsg] = useState<string | null>(null);

  const allLocalFoods = useMemo(
    () => [...customFoods, ...SPANISH_FOODS],
    [customFoods]
  );

  // Alimentos recientes basados en los logs del usuario
  const recentFoodIds = useMemo(() => {
    const ids: string[] = [];
    const logsSorted = Object.values(dailyLogs).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    for (const log of logsSorted) {
      for (const meal of log.meals) {
        if (meal.foodId && !ids.includes(meal.foodId)) {
          ids.push(meal.foodId);
        }
      }
    }
    return ids;
  }, [dailyLogs]);

  const filteredFoods = useMemo(() => {
    if (onlineResults !== null) {
      return onlineResults;
    }

    const qNorm = normalizeSearchText(query);
    const tokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

    let pool = allLocalFoods;
    if (onlyFavorites) {
      pool = pool.filter((f) => favoriteFoodIds.includes(f.id));
    }

    if (category === "recientes" && tokens.length === 0) {
      if (recentFoodIds.length > 0) {
        const map = new Map(pool.map((f) => [f.id, f]));
        const recentItems = recentFoodIds
          .map((id) => map.get(id))
          .filter((item): item is FoodItem => Boolean(item));
        if (recentItems.length > 0) return recentItems.slice(0, 30);
      }
      return pool.slice(0, 20);
    }

    const matchesCategory = (itemCat: FoodCategory): boolean => {
      if (category === "todos" || category === "recientes") return true;
      if (category === "grasas_supl") {
        return (
          itemCat === "grasas_frutos_secos" || itemCat === "suplementos"
        );
      }
      return itemCat === category;
    };

    const filtered = pool.filter((item) => {
      if (!matchesCategory(item.category)) return false;
      if (tokens.length === 0) return true;
      const tags = SPANISH_FOOD_TAGS[item.id]?.join(" ") ?? "";
      const haystack = normalizeSearchText(
        `${item.name} ${item.brand ?? ""} ${FOOD_CATEGORY_LABELS[item.category] ?? ""} ${tags} ${item.barcode ?? ""}`
      );
      return tokens.every((t) => haystack.includes(t));
    });

    return filtered.slice(0, 40);
  }, [
    allLocalFoods,
    category,
    favoriteFoodIds,
    onlyFavorites,
    onlineResults,
    query,
    recentFoodIds,
  ]);

  const handleOnlineSearch = async () => {
    const clean = query.trim();
    if (clean.length < 2) {
      setOnlineMsg("Escribe al menos 2 caracteres para buscar en Open Food Facts.");
      return;
    }
    setOnlineLoading(true);
    setOnlineMsg("Buscando productos en Open Food Facts (España)...");
    try {
      const res = await fetch(
        `/api/foods/search?q=${encodeURIComponent(clean)}&online=1`
      );
      const data = (await res.json()) as {
        items?: FoodItem[];
        foods?: FoodItem[];
        online?: FoodItem[];
        error?: string;
      };
      const items = data.online ?? data.items ?? data.foods ?? [];
      if (!res.ok) {
        setOnlineMsg(data.error || "No se pudo completar la búsqueda online.");
        return;
      }
      setOnlineResults(items);
      setOnlineMsg(
        items.length > 0
          ? `${items.length} resultados encontrados online.`
          : "Sin resultados online para esa búsqueda."
      );
    } catch {
      setOnlineMsg("Error de red al consultar Open Food Facts.");
    } finally {
      setOnlineLoading(false);
    }
  };

  const computeSelectedGrams = (food: FoodItem): number => {
    if (measureMode === "grams") {
      return Math.max(1, Number(gramsInput.replace(",", ".")) || 100);
    }
    const units = Math.max(0.25, Number(unitsInput.replace(",", ".")) || 1);
    return Math.round(units * (food.defaultServingGrams || 100));
  };

  return (
    <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
      {/* Cabecera y conmutador Alimentos / Mis Recetas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[19px] font-bold text-[var(--on-surface)]">
            Base de alimentos
          </h2>
          <p className="text-[12px] text-[var(--on-surface-variant)]">
            285+ alimentos españoles, Open Food Facts y tus recetas frecuentes
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[var(--surface-container-low)] p-1">
          <button
            type="button"
            onClick={() => setSubTab("foods")}
            className={`min-h-[40px] rounded-lg px-3.5 text-[13px] font-semibold transition-colors ${
              subTab === "foods"
                ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            }`}
          >
            Alimentos
          </button>
          <button
            type="button"
            onClick={() => setSubTab("recipes")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold transition-colors ${
              subTab === "recipes"
                ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Mis Recetas ({savedRecipes.length})
          </button>
        </div>
      </div>

      {/* Selector de toma y modo de medida */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
            Añadir a la toma
          </label>
          <select
            value={selectedMealType}
            onChange={(e) => onChangeMealType(e.target.value as MealType)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[13px] font-semibold text-[var(--on-surface)] focus:border-[var(--primary)] focus:outline-none"
          >
            {MEAL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {subTab === "foods" && (
          <>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                Modo de medida
              </label>
              <div className="grid grid-cols-2 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-1">
                <button
                  type="button"
                  onClick={() => setMeasureMode("grams")}
                  className={`min-h-[40px] rounded-lg text-[12px] font-semibold transition-colors ${
                    measureMode === "grams"
                      ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  Por Gramos
                </button>
                <button
                  type="button"
                  onClick={() => setMeasureMode("units")}
                  className={`min-h-[40px] rounded-lg text-[12px] font-semibold transition-colors ${
                    measureMode === "units"
                      ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  Por Ración
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                {measureMode === "grams" ? "Cantidad (gramos)" : "Unidades / raciones"}
              </label>
              {measureMode === "grams" ? (
                <input
                  type="text"
                  inputMode="decimal"
                  value={gramsInput}
                  onChange={(e) => setGramsInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] font-semibold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  inputMode="decimal"
                  value={unitsInput}
                  onChange={(e) => setUnitsInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] font-semibold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              )}
            </div>
          </>
        )}
      </div>

      {subTab === "foods" ? (
        <>
          {/* Buscador + Open Food Facts + Escáner */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--outline)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (onlineResults !== null) {
                    setOnlineResults(null);
                    setOnlineMsg(null);
                  }
                }}
                placeholder="Buscar pollo, avena, yogur griego, marca..."
                className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] pl-10 pr-3 text-[14px] text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleOnlineSearch()}
                disabled={onlineLoading}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3.5 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/60 sm:flex-none"
              >
                {onlineLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
                ) : (
                  <Globe className="h-4 w-4 text-[var(--primary)]" />
                )}
                <span>Online</span>
              </button>

              <button
                type="button"
                onClick={onOpenScanner}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)] sm:flex-none"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>Escanear</span>
              </button>
            </div>
          </div>

          {onlineMsg && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--primary-soft)]/70 px-3 py-2 text-[12px] font-medium text-[var(--on-primary-soft)]">
              <span>{onlineMsg}</span>
              {onlineResults !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlineResults(null);
                    setOnlineMsg(null);
                  }}
                  className="font-semibold underline"
                >
                  Volver a base local
                </button>
              )}
            </div>
          )}

          {/* Filtro Favoritos + Chips de categorías */}
          <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1.5">
            <button
              type="button"
              onClick={() => {
                setOnlineResults(null);
                setOnlyFavorites((v) => !v);
              }}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                onlyFavorites
                  ? "border-[var(--accent)] bg-[var(--accent-container)] text-[var(--on-accent-container)]"
                  : "border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${onlyFavorites ? "fill-current" : ""}`}
              />
              Solo Favoritos
            </button>

            {CATEGORY_CHIPS.map((chip) => {
              const active = category === chip.id && onlineResults === null;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setOnlineResults(null);
                    setOnlineMsg(null);
                    setCategory(chip.id);
                  }}
                  className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Lista de alimentos */}
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {filteredFoods.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-6 text-center">
                <p className="text-[14px] font-semibold text-[var(--on-surface)]">
                  No encontramos alimentos con ese filtro
                </p>
                <p className="mt-1 text-[12px] text-[var(--on-surface-variant)]">
                  Prueba otra palabra o pulsa «Online» para consultar Open Food
                  Facts.
                </p>
              </div>
            ) : (
              filteredFoods.map((food) => {
                const isFav = favoriteFoodIds.includes(food.id);
                const grams = computeSelectedGrams(food);
                const macros = calculateMacrosForGrams(food, grams);
                return (
                  <div
                    key={food.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--outline-variant)]/80 bg-[var(--surface-container-lowest)] p-3 transition-colors hover:border-[var(--secondary-container)] hover:bg-[var(--surface-container-low)]/50"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(food.id)}
                      aria-label={
                        isFav ? "Quitar de favoritos" : "Guardar en favoritos"
                      }
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        isFav
                          ? "border-[var(--accent)]/40 bg-[var(--accent-container)] text-[var(--accent)]"
                          : "border-[var(--outline-variant)] text-[var(--outline)] hover:text-[var(--accent)]"
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${isFav ? "fill-current" : ""}`}
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-[var(--on-surface)]">
                        {food.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--on-surface-variant)]">
                        {food.brand ? `${food.brand} · ` : ""}
                        {food.servingLabel ||
                          `Ración ${food.defaultServingGrams}g`}{" "}
                        ·{" "}
                        <span className="font-mono tabular-nums">
                          {grams}g = {macros.calories} kcal
                        </span>
                      </p>
                      <div className="mt-1 flex flex-wrap gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[var(--macro-protein)]">
                          P {macros.protein}g
                        </span>
                        <span className="text-[var(--macro-carbs)]">
                          C {macros.carbs}g
                        </span>
                        <span className="text-[var(--macro-fat)]">
                          G {macros.fat}g
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddFood(food, grams, selectedMealType)}
                      aria-label={`Añadir ${food.name}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[var(--primary-soft)] px-3.5 text-[13px] font-semibold text-[var(--on-primary-soft)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--on-primary)]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Añadir</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* Pestaña Mis Recetas / Comidas Frecuentes */
        <div className="mt-4 space-y-2.5">
          {savedRecipes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-6 text-center">
              <UtensilsCrossed className="mx-auto h-7 w-7 text-[var(--outline)]" />
              <p className="mt-2 text-[14px] font-semibold text-[var(--on-surface)]">
                Aún no tienes recetas guardadas
              </p>
              <p className="mt-1 text-[12px] text-[var(--on-surface-variant)]">
                Añade comidas a tu diario y pulsa «Guardar como receta» en
                cualquier toma para reutilizarla en un toque.
              </p>
            </div>
          ) : (
            savedRecipes.map((recipe) => (
              <div
                key={recipe.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-bold text-[var(--on-surface)]">
                    {recipe.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-[var(--on-surface-variant)] tabular-nums">
                    {Math.round(recipe.totalCalories)} kcal · P{" "}
                    {recipe.totalProtein}g · C {recipe.totalCarbs}g · G{" "}
                    {recipe.totalFat}g
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--outline)]">
                    {recipe.ingredients.map((i) => i.name).join(", ")}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLogRecipe(recipe.id, selectedMealType)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)]"
                  >
                    <Plus className="h-4 w-4" />
                    Añadir
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecipe(recipe.id)}
                    aria-label={`Eliminar receta ${recipe.name}`}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--outline)] hover:border-[var(--error)] hover:text-[var(--error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
