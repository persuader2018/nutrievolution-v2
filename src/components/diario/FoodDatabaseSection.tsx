"use client";

import React, { useMemo, useRef, useState } from "react";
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
  Sparkles,
  Send,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
} from "lucide-react";
import type {
  DailyLog,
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
import { extractAiItemsFromResponse } from "@/components/diario/naturalLanguageHelper";
import { getSupabaseAccessToken } from "@/lib/cloudSync";

type DisplayFoodItem = FoodItem & { imageUrl?: string };

type QuickFilter = "todos" | "favoritos" | "recientes" | "propios";

const QUICK_FILTERS: Array<{ id: QuickFilter; label: string }> = [
  { id: "todos", label: "Todos" },
  { id: "favoritos", label: "Favoritos" },
  { id: "recientes", label: "Recientes" },
  { id: "propios", label: "Propios" },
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

  onStatus("Conectando con catálogo...");
  const esUrl = `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = await fetchSingleBrowserEndpoint(esUrl, 7500);
    if (found.length > 0) {
      return { onlineItems: found, localItems };
    }
    if (attempt === 0) await waitMs(450);
  }

  onStatus("Ampliando búsqueda...");
  const worldCgiUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24`;
  const worldCgiFound = await fetchSingleBrowserEndpoint(worldCgiUrl, 7500);
  if (worldCgiFound.length > 0) {
    return { onlineItems: worldCgiFound, localItems };
  }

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
  favoriteFoods?: FoodItem[];
  recentFoods?: FoodItem[];
  savedRecipes: SavedRecipe[];
  selectedMealType: MealType;
  canUseAi?: boolean;
  onChangeMealType: (meal: MealType) => void;
  onAddFood: (food: FoodItem, grams: number, mealType: MealType) => void;
  onAddAiItems?: (
    items: Array<{
      name: string;
      grams: number;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
    }>,
    mealType: MealType
  ) => void;
  onToggleFavorite: (food: FoodItem) => void;
  onOpenScanner: () => void;
  onOpenCustomFoodModal: () => void;
  onRemoveCustomFood?: (foodId: string) => void;
  onLogRecipe: (recipeId: string, mealType: MealType) => void;
  onDeleteRecipe: (recipeId: string) => void;
}

export default function FoodDatabaseSection({
  dailyLogs,
  customFoods,
  favoriteFoodIds,
  favoriteFoods,
  recentFoods,
  savedRecipes,
  selectedMealType,
  canUseAi = true,
  onChangeMealType,
  onAddFood,
  onAddAiItems,
  onToggleFavorite,
  onOpenScanner,
  onOpenCustomFoodModal,
  onRemoveCustomFood,
  onLogRecipe,
  onDeleteRecipe,
}: FoodDatabaseSectionProps) {
  const [subTab, setSubTab] = useState<"foods" | "recipes">("foods");
  const [query, setQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("todos");
  const [measureMode, setMeasureMode] = useState<"grams" | "units">("grams");
  const [gramsInput, setGramsInput] = useState("100");
  const [unitsInput, setUnitsInput] = useState("1");

  const [showAiBar, setShowAiBar] = useState(false);
  const [nlText, setNlText] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const nlInputRef = useRef<HTMLInputElement | null>(null);

  const [onlineResults, setOnlineResults] = useState<DisplayFoodItem[] | null>(
    null
  );
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineMsg, setOnlineMsg] = useState<string | null>(null);
  const [onlineMsgTone, setOnlineMsgTone] = useState<"info" | "success">(
    "info"
  );

  const customFoodIds = useMemo(
    () => new Set(customFoods.map((f) => f.id)),
    [customFoods]
  );

  const allLocalFoods = useMemo<DisplayFoodItem[]>(
    () => [...customFoods, ...SPANISH_FOODS],
    [customFoods]
  );

  // Respaldo de recientes a partir de dailyLogs si recentFoods aún no viene poblado
  const fallbackRecentFoods = useMemo<DisplayFoodItem[]>(() => {
    const map = new Map(allLocalFoods.map((f) => [f.id, f]));
    const seen = new Set<string>();
    const list: DisplayFoodItem[] = [];
    const logsSorted = Object.values(dailyLogs).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    for (const log of logsSorted) {
      for (const meal of [...log.meals].reverse()) {
        const key = meal.foodId || `meal:${meal.name.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const found = meal.foodId ? map.get(meal.foodId) : undefined;
        if (found) {
          list.push(found);
        } else if (meal.grams > 0) {
          const factor = 100 / meal.grams;
          list.push({
            id: meal.foodId || `recent_${meal.id}`,
            name: meal.name,
            category: "otros",
            caloriesPer100g: Math.round(meal.calories * factor),
            proteinPer100g: Math.round(meal.protein * factor * 10) / 10,
            carbsPer100g: Math.round(meal.carbs * factor * 10) / 10,
            fatPer100g: Math.round(meal.fat * factor * 10) / 10,
            defaultServingGrams: Math.round(meal.grams),
            imageUrl: meal.imageUrl,
            source: meal.source === "ai" ? "ai" : "local",
          });
        }
        if (list.length >= 40) return list;
      }
    }
    return list;
  }, [allLocalFoods, dailyLogs]);

  // Favoritos completos: combina favoriteFoods del catálogo persistido + coincidencias locales
  const resolvedFavoriteFoods = useMemo<DisplayFoodItem[]>(() => {
    const seen = new Set<string>();
    const result: DisplayFoodItem[] = [];
    if (Array.isArray(favoriteFoods)) {
      for (const f of favoriteFoods) {
        if (!seen.has(f.id)) {
          seen.add(f.id);
          result.push(f);
        }
      }
    }
    for (const f of allLocalFoods) {
      if (favoriteFoodIds.includes(f.id) && !seen.has(f.id)) {
        seen.add(f.id);
        result.push(f);
      }
    }
    return result;
  }, [allLocalFoods, favoriteFoodIds, favoriteFoods]);

  // Recientes completos: prioriza recentFoods del store y añade respaldo de logs
  const resolvedRecentFoods = useMemo<DisplayFoodItem[]>(() => {
    if (Array.isArray(recentFoods) && recentFoods.length > 0) {
      return recentFoods;
    }
    return fallbackRecentFoods;
  }, [fallbackRecentFoods, recentFoods]);

  const filteredFoods = useMemo<DisplayFoodItem[]>(() => {
    if (Array.isArray(onlineResults)) {
      return onlineResults;
    }

    const qNorm = normalizeSearchText(query);
    const tokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

    let pool: DisplayFoodItem[] = allLocalFoods;

    if (quickFilter === "propios") {
      pool = customFoods;
    } else if (quickFilter === "favoritos") {
      pool = resolvedFavoriteFoods;
    } else if (quickFilter === "recientes") {
      pool = resolvedRecentFoods;
    }

    if (tokens.length === 0) {
      return pool.slice(0, 40);
    }

    const filtered = pool.filter((item) => {
      const tags = SPANISH_FOOD_TAGS[item.id]?.join(" ") ?? "";
      const haystack = normalizeSearchText(
        `${item.name} ${item.brand ?? ""} ${FOOD_CATEGORY_LABELS[item.category] ?? ""} ${tags} ${item.barcode ?? ""}`
      );
      return tokens.every((t) => haystack.includes(t));
    });

    return filtered.slice(0, 40);
  }, [
    allLocalFoods,
    customFoods,
    onlineResults,
    query,
    quickFilter,
    resolvedFavoriteFoods,
    resolvedRecentFoods,
  ]);

  const handleOnlineSearch = async () => {
    const clean = query.trim();
    if (clean.length < 2) {
      setOnlineMsgTone("info");
      setOnlineMsg(
        "Escribe al menos 2 letras (ej. «yogur Hacendado») para buscar online."
      );
      return;
    }

    setSubTab("foods");
    setOnlineLoading(true);
    setOnlineMsgTone("info");
    setOnlineMsg("Buscando productos online...");

    try {
      let { onlineItems, localItems } = await runOnlineLookupAttempt(
        clean,
        (status) => setOnlineMsg(status)
      );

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
        setOnlineMsg(`${onlineItems.length} productos online (por 100g).`);
      } else {
        setOnlineResults(null);
        setOnlineMsgTone("info");
        setOnlineMsg(
          "Mostrando nuestra base española. Prueba otra palabra o escanea el código."
        );
      }
    } catch {
      setOnlineResults(null);
      setOnlineMsgTone("info");
      setOnlineMsg("Mostrando nuestra base española local.");
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleNaturalLanguageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlText.trim();
    if (text.length < 2) {
      setNlFeedback({
        tone: "error",
        text: "Escribe qué has comido (ej. «2 tostadas con tomate y café»).",
      });
      nlInputRef.current?.focus();
      return;
    }
    if (!canUseAi) {
      setNlFeedback({
        tone: "error",
        text: "Has alcanzado los 5 análisis gratis este mes. Activa PRO en Cuenta.",
      });
      return;
    }

    setNlLoading(true);
    setNlFeedback(null);
    try {
      const token = await getSupabaseAccessToken();
      if (!token) {
        setNlFeedback({
          tone: "error",
          text: "Inicia sesión (cuenta gratis en 10 segundos en Cuenta) para usar tus 5 análisis IA gratis al mes.",
        });
        return;
      }

      const res = await fetch("/api/ai/analyze-dish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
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
          text: raw.error || "No pudimos analizar esa comida ahora.",
        });
        return;
      }

      const { items, totalCalories } = extractAiItemsFromResponse(raw, text);
      if (items.length === 0) {
        setNlFeedback({
          tone: "error",
          text: "No se detectaron alimentos concretos. Prueba indicando cantidades.",
        });
        return;
      }

      onAddAiItems?.(items, selectedMealType);
      setNlText("");
      setNlFeedback({
        tone: "success",
        text: `¡Añadido! ${items.length} ${items.length === 1 ? "alimento" : "alimentos"} (+${totalCalories} kcal).`,
      });
    } catch {
      setNlFeedback({
        tone: "error",
        text: "Error de conexión con IA. Inténtalo de nuevo.",
      });
    } finally {
      setNlLoading(false);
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
    <section className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
      {/* BLOQUE SUPERIOR 100% INMÓVIL (shrink-0, sin sticky, calibrado para 360px+) */}
      <div className="shrink-0 space-y-2 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-2.5 shadow-sm sm:p-3.5">
        {/* Fila 1: 4 tomas en grid-cols-4 fijo sin desbordar ni envolver */}
        <div className="grid w-full grid-cols-4 gap-1">
          {MEAL_OPTIONS.map((opt) => {
            const active = selectedMealType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeMealType(opt.value)}
                className={`truncate rounded-full border px-1 py-2 text-center text-[11.5px] font-semibold transition-colors sm:text-xs ${
                  active
                    ? "border-[#005036] bg-[#005036] text-white"
                    : "border-[var(--outline-variant)] bg-white text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Fila 2: Barra de búsqueda + botones compactos Online, Escáner, IA y Recetas */}
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#005036]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSubTab("foods");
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
              placeholder="Buscar alimento o marca..."
              className="h-10 w-full rounded-xl border-2 border-[#005036]/30 bg-white pl-9 pr-3 text-[14px] text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[#005036] focus:outline-none focus:ring-2 focus:ring-[#005036]/15"
            />
          </div>

          <div className="grid w-full grid-cols-4 gap-1 sm:flex sm:w-auto sm:shrink-0 sm:gap-1.5">
            <button
              type="button"
              onClick={() => void handleOnlineSearch()}
              disabled={onlineLoading}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-[#B45309] px-2 py-2 text-[11.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#92400E] disabled:opacity-70 sm:px-3 sm:text-[12px]"
            >
              {onlineLoading ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">Online</span>
            </button>

            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-[#005036] px-2 py-2 text-[11.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#186A4B] sm:px-3 sm:text-[12px]"
            >
              <ScanBarcode className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Escáner</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAiBar((v) => !v);
                window.setTimeout(() => nlInputRef.current?.focus(), 60);
              }}
              aria-expanded={showAiBar}
              className={`inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11.5px] font-semibold transition-colors sm:px-3 sm:text-[12px] ${
                showAiBar
                  ? "border-[#005036] bg-[#E6F4EC] text-[#003825]"
                  : "border-[#005036]/25 bg-white text-[#005036] hover:bg-[#E6F4EC]/50"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>IA</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSubTab((t) => (t === "foods" ? "recipes" : "foods"))
              }
              className={`inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11.5px] font-semibold transition-colors sm:px-3 sm:text-[12px] ${
                subTab === "recipes"
                  ? "border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
                  : "border-[var(--outline-variant)] bg-[var(--surface-container-low)] text-[var(--on-surface)]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Recetas</span>
            </button>
          </div>
        </div>

        {/* Desplegable IA rápida (solo visible al pulsar IA) */}
        {showAiBar && (
          <div className="rounded-xl border border-[#005036]/25 bg-[#E6F4EC]/55 p-2">
            <form
              onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
              className="flex flex-col gap-1.5 sm:flex-row"
            >
              <input
                ref={nlInputRef}
                type="text"
                value={nlText}
                onChange={(e) => {
                  setNlText(e.target.value);
                  if (nlFeedback?.tone === "error") setNlFeedback(null);
                }}
                placeholder="Ej: 2 tostadas con tomate, AOVE y café con leche"
                className="h-10 flex-1 rounded-xl border-2 border-[#005036]/30 bg-white px-3 text-[13.5px] text-[var(--on-surface)] focus:border-[#005036] focus:outline-none"
              />
              <button
                type="submit"
                disabled={nlLoading}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#005036] px-4 text-[13px] font-semibold text-white hover:bg-[#186A4B] disabled:opacity-60"
              >
                {nlLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{nlLoading ? "Analizando..." : "Añadir con IA"}</span>
              </button>
            </form>
            {nlFeedback && (
              <div
                role="status"
                className={`mt-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold ${
                  nlFeedback.tone === "success"
                    ? "bg-[#E6F4EC] text-[#003825]"
                    : "bg-[#FFDAD6] text-[#93000A]"
                }`}
              >
                {nlFeedback.tone === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{nlFeedback.text}</span>
              </div>
            )}
          </div>
        )}

        {/* Fila 3: Altura FIJA h-10 en 1 sola línea — + Propio JAMÁS se sale ni en 340px */}
        {subTab === "foods" && (
          <div className="flex h-10 w-full min-w-0 items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <div className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[#005036]/25 bg-[var(--surface-container-low)] p-0.5">
                <button
                  type="button"
                  onClick={() => setMeasureMode("grams")}
                  className={`rounded-md px-2 py-1 text-[12px] font-semibold transition-colors ${
                    measureMode === "grams"
                      ? "bg-[#005036] text-white"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  Gramos
                </button>
                <button
                  type="button"
                  onClick={() => setMeasureMode("units")}
                  className={`rounded-md px-2 py-1 text-[12px] font-semibold transition-colors ${
                    measureMode === "units"
                      ? "bg-[#005036] text-white"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  Ración
                </button>
              </div>

              <input
                type="text"
                inputMode="decimal"
                aria-label={
                  measureMode === "grams"
                    ? "Cantidad en gramos"
                    : "Cantidad en raciones"
                }
                value={measureMode === "grams" ? gramsInput : unitsInput}
                onChange={(e) =>
                  measureMode === "grams"
                    ? setGramsInput(e.target.value)
                    : setUnitsInput(e.target.value)
                }
                className="h-9 w-16 shrink-0 rounded-lg border-2 border-[#005036]/30 bg-white px-1.5 text-center font-mono text-[13px] font-bold text-[var(--on-surface)] tabular-nums focus:border-[#005036] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={onOpenCustomFoodModal}
              className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#005036] bg-[#E6F4EC] px-2.5 py-1.5 text-[12px] font-semibold text-[#003825] transition-colors hover:bg-[#005036] hover:text-white"
            >
              <PlusCircle className="h-3.5 w-3.5 shrink-0" />
              <span>+ Propio</span>
            </button>
          </div>
        )}

        {/* Fila 4: 4 botones de filtro FIJOS en grid-cols-4 y SIN contadores numéricos */}
        {subTab === "foods" && (
          <div className="grid w-full grid-cols-4 gap-1">
            {QUICK_FILTERS.map((f) => {
              const active = quickFilter === f.id && onlineResults === null;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setOnlineResults(null);
                    setOnlineMsg(null);
                    setQuickFilter(f.id);
                  }}
                  className={`flex items-center justify-center rounded-full border px-1 py-2 text-center text-[12px] font-semibold transition-colors ${
                    active
                      ? "border-[#005036] bg-[#005036] text-white"
                      : "border-[var(--outline-variant)] bg-white text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Estado búsqueda online */}
        {onlineMsg && (
          <div
            role="status"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold sm:text-sm ${
              onlineMsgTone === "success"
                ? "border-[#005036]/25 bg-[#E6F4EC] text-[#003825]"
                : "border-[var(--outline-variant)] bg-[var(--surface-container-low)] text-[var(--on-surface)]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              {onlineLoading ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#005036]" />
              ) : onlineMsgTone === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#005036]" />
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
                className="rounded-md bg-white px-2.5 py-0.5 text-xs font-bold text-[#005036] underline"
              >
                Ver base local
              </button>
            )}
          </div>
        )}
      </div>

      {/* RESULTADOS CON SCROLL PROPIO E INDEPENDIENTE */}
      {subTab === "foods" ? (
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pb-4 pr-0.5">
          {filteredFoods.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--outline-variant)] bg-white p-6 text-center">
              <p className="text-base font-semibold text-[var(--on-surface)]">
                {quickFilter === "propios"
                  ? "Todavía no has creado ningún alimento propio"
                  : quickFilter === "favoritos"
                    ? "Aún no tienes alimentos favoritos"
                    : quickFilter === "recientes"
                      ? "Todavía no hay alimentos recientes"
                      : "No hay coincidencias en la base local"}
              </p>
              <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
                {quickFilter === "propios"
                  ? "Pulsa «+ Propio» arriba para añadir uno a medida."
                  : "Pulsa «Online» para buscar en el catálogo o escanea el código de barras."}
              </p>
            </div>
          ) : (
            filteredFoods.map((food) => {
              const isFav = favoriteFoodIds.includes(food.id);
              const isCustom =
                Boolean(food.isCustom) || customFoodIds.has(food.id);
              const grams = computeSelectedGrams(food);
              const macros = calculateMacrosForGrams(food, grams);
              const hasPhoto = Boolean(food.imageUrl && food.imageUrl.trim());

              return (
                <div
                  key={food.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-[var(--outline-variant)] bg-white p-3 shadow-xs transition-all hover:border-[#005036]/40 sm:flex-row sm:items-center sm:justify-between sm:p-3.5"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:items-center">
                    {hasPhoto ? (
                      <img
                        src={food.imageUrl}
                        alt={food.name}
                        className="h-13 w-13 shrink-0 rounded-xl border border-[var(--outline-variant)] object-cover sm:h-15 sm:w-15"
                      />
                    ) : (
                      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] text-[#005036] sm:h-15 sm:w-15">
                        <UtensilsCrossed className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-start gap-1.5">
                        <p className="whitespace-normal break-words text-[14px] font-semibold leading-snug text-[var(--on-surface)]">
                          {food.name}
                        </p>
                        {food.source === "openfoodfacts" && (
                          <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10.5px] font-semibold text-[#78350F]">
                            Online
                          </span>
                        )}
                        {isCustom && (
                          <span className="shrink-0 rounded-full bg-[#E6F4EC] px-2 py-0.5 text-[10.5px] font-semibold text-[#003825]">
                            Propio
                          </span>
                        )}
                      </div>

                      {food.brand && (
                        <p className="whitespace-normal break-words text-[12px] font-medium leading-snug text-[var(--on-surface-variant)]">
                          {food.brand}
                        </p>
                      )}

                      <p className="font-mono text-[11.5px] font-semibold text-[var(--on-surface)] tabular-nums">
                        {grams}g = {macros.calories} kcal
                      </p>

                      <div className="flex flex-wrap gap-2.5 font-mono text-[11.5px] font-semibold tabular-nums">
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

                  <div className="flex items-center gap-1.5 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(food)}
                      aria-label={
                        isFav ? "Quitar de favoritos" : "Guardar en favoritos"
                      }
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        isFav
                          ? "border-[#B45309]/40 bg-[#FEF3C7] text-[#B45309]"
                          : "border-[var(--outline-variant)] bg-white text-[var(--outline)] hover:text-[#B45309]"
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${isFav ? "fill-current" : ""}`}
                      />
                    </button>

                    {isCustom && onRemoveCustomFood && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomFood(food.id)}
                        aria-label={`Eliminar alimento propio ${food.name}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--outline-variant)] bg-white text-[var(--outline)] hover:border-[var(--error)] hover:text-[var(--error)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onAddFood(food, grams, selectedMealType)}
                      aria-label={`Añadir ${food.name}`}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-[#005036] px-3.5 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#186A4B] sm:flex-none"
                    >
                      <Plus className="h-4 w-4 shrink-0" />
                      <span>Añadir</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 pr-0.5">
          <div className="rounded-2xl border border-[var(--outline-variant)] bg-white p-4 shadow-xs sm:p-5">
          {savedRecipes.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-7 text-center">
              <UtensilsCrossed className="mx-auto h-7 w-7 text-[var(--outline)]" />
              <p className="mt-2 text-base font-semibold text-[var(--on-surface)]">
                Aún no tienes recetas guardadas
              </p>
              <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
                Pulsa «Guardar receta» en cualquier comida del Diario para
                reutilizarla en un toque.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {savedRecipes.map((recipe) => (
                <div
                  key={recipe.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--outline-variant)] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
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
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#005036] px-4 text-sm font-bold text-white hover:bg-[#186A4B] sm:flex-none"
                    >
                      <Plus className="h-4 w-4" />
                      Añadir
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecipe(recipe.id)}
                      aria-label={`Eliminar receta ${recipe.name}`}
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--outline)] hover:border-[var(--error)] hover:text-[var(--error)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      )}
    </section>
  );
}
