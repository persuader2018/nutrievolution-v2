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
  Scale,
  CheckCircle2,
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

type DisplayFoodItem = FoodItem & { imageUrl?: string };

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
  { value: "snack", label: "Tentempié" },
];

const STOP_WORDS = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "con",
  "sin",
  "en",
  "y",
  "o",
  "a",
  "al",
  "para",
  "por",
  "un",
  "una",
  "tipo",
]);

interface RawBrowserOffProduct {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  serving_quantity?: number | string;
  image_front_small_url?: string;
  image_small_url?: string;
  image_thumb_url?: string;
  image_url?: string;
  nutriments?: Record<string, number | string | undefined>;
}

function toSafeNum(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const n = Number(val.replace(",", "."));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function simplifySearchQuery(rawQuery: string): string | null {
  const cleaned = normalizeSearchText(rawQuery).replace(/[^a-z0-9\s]/g, " ");
  const words = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  if (words.length <= 1) return null;
  const reduced = words.slice(0, 2).join(" ");
  if (reduced === normalizeSearchText(rawQuery)) {
    return words[0] ?? null;
  }
  return reduced;
}

/**
 * Normaliza un producto de Open Food Facts directamente en el navegador
 * estrictamente a valores por 100g, conservando nombre completo, marca completa y foto.
 */
function normalizeBrowserOffProduct(
  pr: RawBrowserOffProduct
): DisplayFoodItem | null {
  const rawName = (pr.product_name_es || pr.product_name || "").trim();
  if (!rawName || rawName.length < 2) return null;

  const n = pr.nutriments || {};
  const servingG = toSafeNum(pr.serving_quantity);
  const servingFactor =
    servingG && servingG >= 5 && servingG <= 1000 ? 100 / servingG : null;

  let kcal =
    toSafeNum(n["energy-kcal_100g"]) ??
    (toSafeNum(n["energy_100g"]) !== null
      ? Math.round((toSafeNum(n["energy_100g"]) as number) / 4.184)
      : null);

  if (kcal === null && servingFactor) {
    const kcalServing = toSafeNum(n["energy-kcal_serving"]);
    if (kcalServing !== null) kcal = kcalServing * servingFactor;
  }

  let prot = toSafeNum(n["proteins_100g"]);
  if (prot === null && servingFactor) {
    const pServ = toSafeNum(n["proteins_serving"]);
    if (pServ !== null) prot = pServ * servingFactor;
  }

  let carbs = toSafeNum(n["carbohydrates_100g"]);
  if (carbs === null && servingFactor) {
    const cServ = toSafeNum(n["carbohydrates_serving"]);
    if (cServ !== null) carbs = cServ * servingFactor;
  }

  let fat = toSafeNum(n["fat_100g"]);
  if (fat === null && servingFactor) {
    const fServ = toSafeNum(n["fat_serving"]);
    if (fServ !== null) fat = fServ * servingFactor;
  }

  const safeProt = Math.max(0, Math.min(100, Math.round((prot ?? 0) * 10) / 10));
  const safeCarbs = Math.max(
    0,
    Math.min(100, Math.round((carbs ?? 0) * 10) / 10)
  );
  const safeFat = Math.max(0, Math.min(100, Math.round((fat ?? 0) * 10) / 10));
  const safeKcal = Math.max(
    0,
    Math.min(
      950,
      Math.round(
        kcal !== null ? kcal : safeProt * 4 + safeCarbs * 4 + safeFat * 9
      )
    )
  );

  if (safeKcal === 0 && safeProt === 0 && safeCarbs === 0 && safeFat === 0) {
    return null;
  }

  const fullBrand = (pr.brands || "").trim() || undefined;
  const imageUrl =
    (
      pr.image_front_small_url ||
      pr.image_small_url ||
      pr.image_thumb_url ||
      pr.image_url ||
      ""
    ).trim() || undefined;

  const defaultServing =
    servingG && servingG >= 5 && servingG <= 1000 ? Math.round(servingG) : 100;

  return {
    id: `off_${pr.code || Math.random().toString(36).slice(2, 10)}`,
    name: rawName,
    brand: fullBrand,
    barcode: pr.code || undefined,
    imageUrl,
    category: "otros",
    caloriesPer100g: safeKcal,
    proteinPer100g: safeProt,
    carbsPer100g: safeCarbs,
    fatPer100g: safeFat,
    defaultServingGrams: defaultServing,
    servingLabel: `Ración (${defaultServing}g)`,
    source: "openfoodfacts",
  };
}

async function fetchSingleBrowserEndpoint(
  url: string,
  timeoutMs = 7500
): Promise<DisplayFoodItem[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      products?: RawBrowserOffProduct[];
    };
    if (!Array.isArray(json.products) || json.products.length === 0) return [];

    const seen = new Set<string>();
    const normalized: DisplayFoodItem[] = [];
    for (const pr of json.products) {
      const item = normalizeBrowserOffProduct(pr);
      if (!item) continue;
      const key = `${item.name.toLowerCase()}|${(item.brand || "").toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push(item);
    }
    return normalized;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

async function runOnlineLookupAttempt(
  term: string,
  onStatus: (msg: string) => void
): Promise<{
  onlineItems: DisplayFoodItem[];
  localItems: DisplayFoodItem[];
}> {
  const encoded = encodeURIComponent(term);
  let localItems: DisplayFoodItem[] = [];

  // 1. Intento vía servidor Next.js
  onStatus("Buscando productos online...");
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`/api/foods/search?q=${encoded}&online=1`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        results?: DisplayFoodItem[];
        onlineCount?: number;
      };
      if (Array.isArray(data.results)) {
        const onlineOnly = data.results.filter(
          (i) => i.source === "openfoodfacts"
        );
        localItems = data.results.filter((i) => i.source !== "openfoodfacts");
        if (onlineOnly.length > 0) {
          return { onlineItems: onlineOnly, localItems };
        }
      }
    }
  } catch {
    // Reintento silencioso en navegador
  }

  // 2. Directo en navegador: es.openfoodfacts.org (hasta 2 intentos con pausa breve)
  onStatus("Conectando con catálogo...");
  const esUrl = `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = await fetchSingleBrowserEndpoint(esUrl, 7500);
    if (found.length > 0) {
      return { onlineItems: found, localItems };
    }
    if (attempt === 0) await waitMs(450);
  }

  // 3. Directo en navegador: world.openfoodfacts.org/cgi/search.pl
  onStatus("Ampliando búsqueda...");
  const worldCgiUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24`;
  const worldCgiFound = await fetchSingleBrowserEndpoint(worldCgiUrl, 7500);
  if (worldCgiFound.length > 0) {
    return { onlineItems: worldCgiFound, localItems };
  }

  // 4. Directo en navegador: world.openfoodfacts.org/api/v2/search
  const worldV2Url = `https://world.openfoodfacts.org/api/v2/search?search_terms=${encoded}&page_size=24`;
  const worldV2Found = await fetchSingleBrowserEndpoint(worldV2Url, 7500);
  if (worldV2Found.length > 0) {
    return { onlineItems: worldV2Found, localItems };
  }

  return { onlineItems: [], localItems };
}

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

  const [onlineResults, setOnlineResults] = useState<DisplayFoodItem[] | null>(
    null
  );
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineMsg, setOnlineMsg] = useState<string | null>(null);
  const [onlineMsgTone, setOnlineMsgTone] = useState<"info" | "success">(
    "info"
  );

  const allLocalFoods = useMemo<DisplayFoodItem[]>(
    () => [...customFoods, ...SPANISH_FOODS],
    [customFoods]
  );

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

  const filteredFoods = useMemo<DisplayFoodItem[]>(() => {
    if (Array.isArray(onlineResults)) {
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
          .filter((item): item is DisplayFoodItem => Boolean(item));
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

  // Búsqueda online persistente y silenciosa: reintenta y simplifica consulta sin mostrar errores
  const handleOnlineSearch = async () => {
    const clean = query.trim();
    if (clean.length < 2) {
      setOnlineMsgTone("info");
      setOnlineMsg(
        "Escribe al menos 2 letras en el buscador (ej. «yogur Hacendado» o «pan bimbo»)."
      );
      return;
    }

    setOnlineLoading(true);
    setOnlineMsgTone("info");
    setOnlineMsg("Buscando productos online...");

    try {
      // Intento completo con la consulta exacta
      let { onlineItems, localItems } = await runOnlineLookupAttempt(
        clean,
        (status) => setOnlineMsg(status)
      );

      // Si devuelve 0 y tiene varias palabras, simplifica automáticamente la consulta e itera
      if (onlineItems.length === 0) {
        const simplified = simplifySearchQuery(clean);
        if (simplified && simplified.length >= 2) {
          setOnlineMsg("Ampliando búsqueda...");
          const retry = await runOnlineLookupAttempt(simplified, (status) =>
            setOnlineMsg(status)
          );
          if (retry.onlineItems.length > 0) {
            onlineItems = retry.onlineItems;
          }
          if (localItems.length === 0 && retry.localItems.length > 0) {
            localItems = retry.localItems;
          }
        }
      }

      if (onlineItems.length > 0) {
        setOnlineResults([...onlineItems, ...localItems]);
        setOnlineMsgTone("success");
        setOnlineMsg(
          `Encontrados ${onlineItems.length} productos online (valores por 100g).`
        );
      } else {
        setOnlineResults(null);
        setOnlineMsgTone("info");
        setOnlineMsg(
          "Mostrando coincidencias de nuestra base española. Prueba otra palabra clave o escanea el código de barras."
        );
      }
    } catch {
      setOnlineResults(null);
      setOnlineMsgTone("info");
      setOnlineMsg(
        "Mostrando resultados de nuestra base española local."
      );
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
    <section className="space-y-5">
      {/* PASO 1: ELIGE LA COMIDA + CONMUTADOR ALIMENTOS / MIS RECETAS */}
      <div className="rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#005036] font-mono text-sm font-bold text-white">
              1
            </span>
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--on-surface)]">
                Elige la comida del día
              </h3>
              <p className="text-sm text-[var(--on-surface-variant)]">
                Todo lo que añadas irá directo a esta toma
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-1">
            <button
              type="button"
              onClick={() => setSubTab("foods")}
              className={`min-h-[42px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                subTab === "foods"
                  ? "bg-[#005036] text-white shadow-xs"
                  : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
              }`}
            >
              Base de Alimentos
            </button>
            <button
              type="button"
              onClick={() => setSubTab("recipes")}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors ${
                subTab === "recipes"
                  ? "bg-[#005036] text-white shadow-xs"
                  : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
              }`}
            >
              <Bookmark className="h-4 w-4" />
              Mis Recetas ({savedRecipes.length})
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {MEAL_OPTIONS.map((opt) => {
            const active = selectedMealType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeMealType(opt.value)}
                className={`min-h-[48px] rounded-2xl border-2 px-4 text-base font-semibold transition-all ${
                  active
                    ? "border-[#005036] bg-[#E6F4EC] text-[#003825] shadow-xs"
                    : "border-[var(--outline-variant)] bg-white text-[var(--on-surface-variant)] hover:border-[#005036]/40 hover:bg-[var(--surface-container-low)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === "foods" ? (
        <>
          {/* PASO 2: BUSCA UN ALIMENTO LOCAL, ONLINE O ESCANEA CÓDIGO */}
          <div className="rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#005036] font-mono text-sm font-bold text-white">
                2
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--on-surface)]">
                  Busca un alimento o escanea su envase
                </h3>
                <p className="text-sm text-[var(--on-surface-variant)]">
                  Escribe el nombre o marca y busca al instante o en el catálogo
                  online
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#005036]" />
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
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && query.trim().length >= 2) {
                      e.preventDefault();
                      void handleOnlineSearch();
                    }
                  }}
                  placeholder="Ej: pechuga de pollo, yogur Hacendado, avena..."
                  className="min-h-[52px] w-full rounded-2xl border-2 border-[#005036]/30 bg-white pl-12 pr-4 text-base font-medium text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleOnlineSearch()}
                  disabled={onlineLoading}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#B45309] px-5 text-base font-bold text-white shadow-sm transition-all hover:bg-[#92400E] active:scale-[0.99] disabled:opacity-70"
                >
                  {onlineLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Globe className="h-5 w-5" />
                  )}
                  <span>
                    {onlineLoading
                      ? onlineMsg || "Buscando productos online..."
                      : "Buscar Online (Open Food Facts)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#005036] px-5 text-base font-bold text-white shadow-sm transition-all hover:bg-[#186A4B] active:scale-[0.99]"
                >
                  <ScanBarcode className="h-5 w-5" />
                  <span>Escanear Código de Barras</span>
                </button>
              </div>
            </div>

            {onlineMsg && (
              <div
                role="status"
                className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                  onlineMsgTone === "success"
                    ? "border-[#005036]/25 bg-[#E6F4EC] text-[#003825]"
                    : "border-[var(--outline-variant)] bg-[var(--surface-container-low)] text-[var(--on-surface)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  {onlineLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#005036]" />
                  ) : onlineMsgTone === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005036]" />
                  ) : null}
                  <span>{onlineMsg}</span>
                </span>
                {onlineResults !== null && !onlineLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineResults(null);
                      setOnlineMsg(null);
                    }}
                    className="rounded-lg bg-white/90 px-3 py-1 text-xs font-bold text-[#005036] underline"
                  >
                    Volver a base española
                  </button>
                )}
              </div>
            )}

            {/* Filtro Favoritos + Chips de categorías */}
            <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1.5">
              <button
                type="button"
                onClick={() => {
                  setOnlineResults(null);
                  setOnlyFavorites((v) => !v);
                }}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-semibold transition-colors ${
                  onlyFavorites
                    ? "border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
                    : "border-[var(--outline-variant)] bg-white text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                }`}
              >
                <Star
                  className={`h-4 w-4 ${onlyFavorites ? "fill-current" : ""}`}
                />
                Favoritos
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
                    className={`min-h-[42px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                      active
                        ? "border-[#005036] bg-[#005036] text-white"
                        : "border-[var(--outline-variant)] bg-white text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PASO 3: INDICA CANTIDAD Y AÑADE */}
          <div className="rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#005036] font-mono text-sm font-bold text-white">
                  3
                </span>
                <div>
                  <h3 className="font-display text-xl font-semibold text-[var(--on-surface)]">
                    Indica la cantidad y añade
                  </h3>
                  <p className="text-sm text-[var(--on-surface-variant)]">
                    Ajusta gramos o raciones antes de pulsar «Añadir»
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="grid grid-cols-2 rounded-xl border-2 border-[#005036]/25 bg-[var(--surface-container-low)] p-1">
                  <button
                    type="button"
                    onClick={() => setMeasureMode("grams")}
                    className={`min-h-[42px] rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                      measureMode === "grams"
                        ? "bg-[#005036] text-white shadow-xs"
                        : "text-[var(--on-surface-variant)]"
                    }`}
                  >
                    Por Gramos
                  </button>
                  <button
                    type="button"
                    onClick={() => setMeasureMode("units")}
                    className={`min-h-[42px] rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                      measureMode === "units"
                        ? "bg-[#005036] text-white shadow-xs"
                        : "text-[var(--on-surface-variant)]"
                    }`}
                  >
                    Por Ración
                  </button>
                </div>

                <div className="relative flex items-center">
                  <Scale className="pointer-events-none absolute left-3 h-4 w-4 text-[#005036]" />
                  {measureMode === "grams" ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Cantidad en gramos"
                      value={gramsInput}
                      onChange={(e) => setGramsInput(e.target.value)}
                      className="min-h-[48px] w-28 rounded-xl border-2 border-[#005036]/30 bg-white pl-9 pr-3 font-mono text-base font-bold text-[var(--on-surface)] tabular-nums focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                    />
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Cantidad en raciones"
                      value={unitsInput}
                      onChange={(e) => setUnitsInput(e.target.value)}
                      className="min-h-[48px] w-28 rounded-xl border-2 border-[#005036]/30 bg-white pl-9 pr-3 font-mono text-base font-bold text-[var(--on-surface)] tabular-nums focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                    />
                  )}
                  <span className="ml-2 text-sm font-semibold text-[var(--on-surface-variant)]">
                    {measureMode === "grams" ? "g" : "uds"}
                  </span>
                </div>
              </div>
            </div>

            {/* Listado de alimentos — 100% legible sin truncar nombre ni marca, con foto */}
            <div className="mt-5 max-h-[560px] space-y-3 overflow-y-auto pr-1">
              {filteredFoods.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-7 text-center">
                  <p className="text-base font-semibold text-[var(--on-surface)]">
                    No encontramos alimentos locales con ese filtro
                  </p>
                  <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
                    Pulsa el botón «Buscar Online (Open Food Facts)» arriba para
                    buscar cualquier marca o supermercado.
                  </p>
                </div>
              ) : (
                filteredFoods.map((food) => {
                  const isFav = favoriteFoodIds.includes(food.id);
                  const grams = computeSelectedGrams(food);
                  const macros = calculateMacrosForGrams(food, grams);
                  const hasPhoto = Boolean(
                    food.imageUrl && food.imageUrl.trim()
                  );
                  return (
                    <div
                      key={food.id}
                      className="flex flex-col gap-3 rounded-2xl border border-[var(--outline-variant)] bg-white p-4 transition-all hover:border-[#005036]/40 hover:bg-[var(--surface-container-low)]/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      {/* Bloque foto + nombre completo + marca completa + macros */}
                      <div className="flex items-start gap-3.5 sm:items-center">
                        {hasPhoto ? (
                          <img
                            src={food.imageUrl}
                            alt={food.name}
                            className="h-14 w-14 shrink-0 rounded-xl border border-[var(--outline-variant)] object-cover sm:h-16 sm:w-16"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] text-[#005036] sm:h-16 sm:w-16">
                            <UtensilsCrossed className="h-6 w-6" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-start gap-2">
                            <p className="whitespace-normal break-words text-base font-bold leading-snug text-[var(--on-surface)]">
                              {food.name}
                            </p>
                            {food.source === "openfoodfacts" && (
                              <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-bold text-[#78350F]">
                                Online
                              </span>
                            )}
                          </div>

                          {food.brand && (
                            <p className="whitespace-normal break-words text-sm font-medium leading-snug text-[var(--on-surface-variant)]">
                              {food.brand}
                            </p>
                          )}

                          <p className="font-mono text-sm font-bold text-[var(--on-surface)] tabular-nums">
                            {grams}g = {macros.calories} kcal
                          </p>

                          <div className="flex flex-wrap gap-3 font-mono text-xs font-semibold tabular-nums sm:text-sm">
                            <span className="text-[#0F766E]">
                              P {macros.protein}g
                            </span>
                            <span className="text-[#B45309]">
                              C {macros.carbs}g
                            </span>
                            <span className="text-[#914847]">
                              G {macros.fat}g
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Acciones: favorito + añadir (sin aplastar texto en móvil) */}
                      <div className="flex items-center gap-2 sm:shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(food.id)}
                          aria-label={
                            isFav
                              ? "Quitar de favoritos"
                              : "Guardar en favoritos"
                          }
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isFav
                              ? "border-[#B45309]/40 bg-[#FEF3C7] text-[#B45309]"
                              : "border-[var(--outline-variant)] bg-white text-[var(--outline)] hover:text-[#B45309]"
                          }`}
                        >
                          <Star
                            className={`h-5 w-5 ${isFav ? "fill-current" : ""}`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onAddFood(food, grams, selectedMealType)
                          }
                          aria-label={`Añadir ${food.name}`}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#005036] px-5 text-base font-bold text-white shadow-xs transition-colors hover:bg-[#186A4B] sm:flex-none"
                        >
                          <Plus className="h-5 w-5" />
                          <span>Añadir</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      ) : (
        /* Pestaña Mis Recetas / Comidas Frecuentes */
        <div className="rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical sm:p-6">
          {savedRecipes.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-8 text-center">
              <UtensilsCrossed className="mx-auto h-8 w-8 text-[var(--outline)]" />
              <p className="mt-2 text-base font-semibold text-[var(--on-surface)]">
                Aún no tienes recetas guardadas
              </p>
              <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
                Añade comidas a tu diario y pulsa «Guardar receta» en cualquier
                toma para reutilizarla en un toque.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedRecipes.map((recipe) => (
                <div
                  key={recipe.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--outline-variant)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-normal break-words font-display text-lg font-semibold leading-snug text-[var(--on-surface)]">
                      {recipe.name}
                    </p>
                    <p className="mt-0.5 font-mono text-sm text-[var(--on-surface-variant)] tabular-nums">
                      {Math.round(recipe.totalCalories)} kcal · P{" "}
                      {recipe.totalProtein}g · C {recipe.totalCarbs}g · G{" "}
                      {recipe.totalFat}g
                    </p>
                    <p className="mt-0.5 whitespace-normal break-words text-xs text-[var(--outline)]">
                      {recipe.ingredients.map((i) => i.name).join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => onLogRecipe(recipe.id, selectedMealType)}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#005036] px-4 text-sm font-bold text-white hover:bg-[#186A4B] sm:flex-none"
                    >
                      <Plus className="h-4 w-4" />
                      Añadir
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecipe(recipe.id)}
                      aria-label={`Eliminar receta ${recipe.name}`}
                      className="flex h-[46px] w-[46px] items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--outline)] hover:border-[var(--error)] hover:text-[var(--error)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
