import { NextRequest, NextResponse } from "next/server";
import { searchLocalSpanishFoods } from "@/data/spanish-foods";
import type { FoodCategory, FoodItem } from "@/types/nutrition";
import {
  normalizeOffProduct,
  OFF_FIELDS,
  OFF_USER_AGENT,
  type RawOffProduct,
} from "../_off";

export const maxDuration = 30;

const SPANISH_STOP_WORDS = new Set([
  "de",
  "del",
  "la",
  "las",
  "el",
  "los",
  "con",
  "sin",
  "en",
  "al",
  "a",
  "y",
  "e",
  "o",
  "para",
  "por",
  "un",
  "una",
  "unos",
  "unas",
]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildQueryVariants(original: string): string[] {
  const variants: string[] = [original.trim()];
  const noAccents = original
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (noAccents && noAccents.toLowerCase() !== original.trim().toLowerCase()) {
    variants.push(noAccents);
  }

  const meaningfulWords = noAccents
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !SPANISH_STOP_WORDS.has(w.toLowerCase()));

  if (meaningfulWords.length >= 2) {
    const simplified = meaningfulWords.join(" ");
    if (!variants.some((v) => v.toLowerCase() === simplified.toLowerCase())) {
      variants.push(simplified);
    }
    const topTwo = meaningfulWords.slice(0, 2).join(" ");
    if (!variants.some((v) => v.toLowerCase() === topTwo.toLowerCase())) {
      variants.push(topTwo);
    }
  } else if (meaningfulWords.length === 1) {
    const single = meaningfulWords[0];
    if (!variants.some((v) => v.toLowerCase() === single.toLowerCase())) {
      variants.push(single);
    }
  }

  return variants.slice(0, 3);
}

async function queryEndpointsOnce(
  term: string,
  lang: "es" | "en" = "es"
): Promise<{ items: FoodItem[]; lastError?: string }> {
  const encoded = encodeURIComponent(term);
  const endpoints =
    lang === "en"
      ? [
          `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`,
          `https://world.openfoodfacts.org/api/v2/search?search_terms=${encoded}&page_size=24&fields=${OFF_FIELDS}`,
          `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`,
        ]
      : [
          `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`,
          `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`,
          `https://world.openfoodfacts.org/api/v2/search?search_terms=${encoded}&countries_tags_en=spain&page_size=24&fields=${OFF_FIELDS}`,
        ];

  let lastError: string | undefined;

  for (const url of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": OFF_USER_AGENT,
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = `Open Food Facts respondió HTTP ${res.status}.`;
        continue;
      }

      const data = (await res.json()) as { products?: RawOffProduct[] };
      if (!Array.isArray(data.products) || data.products.length === 0) {
        continue;
      }

      const seen = new Set<string>();
      const normalized: FoodItem[] = [];
      for (const pr of data.products) {
        const item = normalizeOffProduct(pr);
        if (!item) continue;
        const dedupKey = `${item.name.toLowerCase()}|${(
          item.brand || ""
        ).toLowerCase()}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        normalized.push(item);
      }

      if (normalized.length > 0) {
        return { items: normalized };
      }
    } catch (err) {
      lastError =
        err instanceof Error && err.name === "AbortError"
          ? "Tiempo de espera agotado al consultar Open Food Facts."
          : "No se pudo conectar con Open Food Facts desde el servidor.";
    } finally {
      clearTimeout(timer);
    }
  }

  return { items: [], lastError };
}

async function fetchOpenFoodFactsPersistent(
  query: string,
  lang: "es" | "en" = "es"
): Promise<{ items: FoodItem[]; error?: string; usedQuery?: string }> {
  const variants = buildQueryVariants(query);
  let lastError: string | undefined;

  // Hasta 3 intentos silenciosos con backoff corto, iterando también variantes simplificadas
  for (let attempt = 0; attempt < 3; attempt++) {
    const term = variants[Math.min(attempt, variants.length - 1)] || query;
    const { items, lastError: err } = await queryEndpointsOnce(term, lang);
    if (items.length > 0) {
      return { items, usedQuery: term };
    }
    if (err) lastError = err;
    if (attempt < 2) {
      await sleep(250 * (attempt + 1));
    }
  }

  return {
    items: [],
    error: lastError || "Open Food Facts no devolvió resultados online.",
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().slice(0, 100);
    const lang: "es" | "en" =
      searchParams.get("lang") === "en" ? "en" : "es";
    const category = (searchParams.get("category") || "all") as
      | FoodCategory
      | "all";
    const online =
      searchParams.get("online") === "1" ||
      searchParams.get("online") === "true";

    const localResults = searchLocalSpanishFoods(q, category, 40);

    if (!online || q.length < 2) {
      return NextResponse.json({
        query: q,
        lang,
        online: false,
        results: localResults,
        localCount: localResults.length,
        onlineCount: 0,
      });
    }

    const {
      items: offResults,
      error: onlineError,
      usedQuery,
    } = await fetchOpenFoodFactsPersistent(q, lang);
    const combined = [...offResults, ...localResults];

    return NextResponse.json({
      query: q,
      lang,
      usedQuery: usedQuery || q,
      online: true,
      results: combined,
      localCount: localResults.length,
      onlineCount: offResults.length,
      ...(offResults.length === 0 && onlineError ? { onlineError } : {}),
    });
  } catch {
    return NextResponse.json({
      query: "",
      online: false,
      results: searchLocalSpanishFoods("", "all", 40),
      localCount: 40,
      onlineCount: 0,
      onlineError:
        "No se pudo completar la búsqueda online en este momento. Mostrando la base española local.",
    });
  }
}
