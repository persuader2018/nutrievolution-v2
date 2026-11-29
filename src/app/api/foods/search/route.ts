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

async function fetchOpenFoodFactsSearch(
  query: string
): Promise<{ items: FoodItem[]; error?: string }> {
  const encoded = encodeURIComponent(query);
  const endpoints = [
    `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`,
    `https://world.openfoodfacts.org/api/v2/search?search_terms=${encoded}&countries_tags_en=spain&page_size=24&fields=${OFF_FIELDS}`,
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&search_simple=1&action=process&json=1&page_size=20&fields=${OFF_FIELDS}`,
  ];

  let lastError = "Open Food Facts no devolvió resultados online.";

  for (const url of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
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

  return { items: [], error: lastError };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().slice(0, 100);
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
        online: false,
        results: localResults,
        localCount: localResults.length,
        onlineCount: 0,
      });
    }

    const { items: offResults, error: onlineError } =
      await fetchOpenFoodFactsSearch(q);
    const combined = [...offResults, ...localResults];

    return NextResponse.json({
      query: q,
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
