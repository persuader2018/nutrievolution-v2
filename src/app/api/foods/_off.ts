import type { FoodCategory, FoodItem } from "@/types/nutrition";

export const OFF_USER_AGENT =
  "Nutrievolution/2.0 (josejavier.fernandezroman@gmail.com)";

export const OFF_FIELDS =
  "code,product_name,product_name_es,generic_name,generic_name_es,brands,nutriments,serving_size,serving_quantity,categories_tags,image_front_small_url,image_small_url,image_thumb_url,image_url";

export interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  generic_name?: string;
  generic_name_es?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  categories_tags?: string[];
  image_front_small_url?: string;
  image_small_url?: string;
  image_thumb_url?: string;
  image_url?: string;
  nutriments?: Record<string, unknown>;
}

export function sanitizeText(value: unknown, maxLen = 140): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeImageUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function toNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(",", "."));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function parseServingGrams(
  servingSize?: string,
  servingQuantity?: number | string
): number {
  const qty = toNum(servingQuantity);
  if (qty && qty >= 5 && qty <= 2000) return Math.round(qty);
  if (servingSize) {
    const match = servingSize.match(/(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i);
    if (match) {
      const parsed = toNum(match[1]);
      if (parsed && parsed >= 5 && parsed <= 2000) return Math.round(parsed);
    }
  }
  return 100;
}

/**
 * Extrae el valor estrictamente por 100g.
 * Corrige el bug de la v2 que mezclaba *_serving como si fuese por 100g.
 */
function extractPer100g(
  nu: Record<string, unknown>,
  baseKey: string,
  servingGrams: number,
  hasExplicitServing: boolean
): number | null {
  const direct = toNum(nu[`${baseKey}_100g`]);
  if (direct !== null && direct >= 0) return direct;

  if (hasExplicitServing && servingGrams > 0) {
    const perServing = toNum(nu[`${baseKey}_serving`]);
    if (perServing !== null && perServing >= 0) {
      return (perServing * 100) / servingGrams;
    }
  }
  return null;
}

function inferCategory(tags?: string[]): FoodCategory {
  const joined = (tags || []).join(" ").toLowerCase();
  if (/fruit|fruta|manzana|platano/.test(joined)) return "frutas";
  if (/vegetable|verdura|hortaliza|ensalada/.test(joined)) return "verduras";
  if (/meat|carne|pollo|pavo|jamon|embutido|pork|beef/.test(joined))
    return "carnes";
  if (/fish|seafood|pescado|atun|salmon|marisco/.test(joined))
    return "pescados";
  if (/dairy|lacteo|yogur|cheese|queso|milk|leche|egg|huevo/.test(joined))
    return "huevos_lacteos";
  if (
    /cereal|bread|pan|pasta|rice|arroz|legume|legumbre|oat|avena/.test(joined)
  )
    return "legumbres_cereales";
  if (/oil|aceite|nut|fruto-seco|seed|semilla|chocolate/.test(joined))
    return "grasas_frutos_secos";
  if (/supplement|protein-powder|whey/.test(joined)) return "suplementos";
  if (/beverage|drink|bebida|water|coffee|juice|zumo/.test(joined))
    return "bebidas";
  if (/meal|plato|prepared|pizza|soup|gazpacho|hummus/.test(joined))
    return "platos_preparados";
  return "otros";
}

export function normalizeOffProduct(pr: RawOffProduct): FoodItem | null {
  const rawName = sanitizeText(
    pr.product_name_es ||
      pr.product_name ||
      pr.generic_name_es ||
      pr.generic_name ||
      "",
    140
  );
  const brand = sanitizeText(pr.brands || "", 120);
  const name = rawName || brand;
  if (!name) return null;

  const nu = pr.nutriments || {};
  const hasExplicitServing = Boolean(
    toNum(pr.serving_quantity) ||
      (pr.serving_size && /\d+\s*(?:g|ml)\b/i.test(pr.serving_size))
  );
  const servingGrams = parseServingGrams(pr.serving_size, pr.serving_quantity);

  const p = extractPer100g(nu, "proteins", servingGrams, hasExplicitServing);
  const c = extractPer100g(
    nu,
    "carbohydrates",
    servingGrams,
    hasExplicitServing
  );
  const f = extractPer100g(nu, "fat", servingGrams, hasExplicitServing);
  const fiber = extractPer100g(nu, "fiber", servingGrams, hasExplicitServing);

  let kcal = extractPer100g(
    nu,
    "energy-kcal",
    servingGrams,
    hasExplicitServing
  );
  if (kcal === null || kcal <= 0) {
    const kj =
      extractPer100g(nu, "energy-kj", servingGrams, hasExplicitServing) ??
      extractPer100g(nu, "energy", servingGrams, hasExplicitServing);
    if (kj !== null && kj > 0) {
      kcal = kj / 4.184;
    } else if (p !== null || c !== null || f !== null) {
      kcal = (p ?? 0) * 4 + (c ?? 0) * 4 + (f ?? 0) * 9;
    }
  }

  // Descartar productos sin ningún dato nutricional útil
  if (kcal === null && p === null && c === null && f === null) {
    return null;
  }

  const safeKcal = Math.min(950, Math.max(0, Math.round(kcal ?? 0)));
  const safeP = Math.min(100, Math.max(0, Math.round((p ?? 0) * 10) / 10));
  const safeC = Math.min(100, Math.max(0, Math.round((c ?? 0) * 10) / 10));
  const safeF = Math.min(100, Math.max(0, Math.round((f ?? 0) * 10) / 10));
  const safeFiber =
    fiber !== null
      ? Math.min(100, Math.max(0, Math.round(fiber * 10) / 10))
      : undefined;

  const barcode = sanitizeText(pr.code || "", 32).replace(/\D/g, "");
  const servingLabel =
    sanitizeText(pr.serving_size || "", 50) || `1 ración (${servingGrams}g)`;
  const imageUrl =
    sanitizeImageUrl(pr.image_front_small_url) ||
    sanitizeImageUrl(pr.image_small_url) ||
    sanitizeImageUrl(pr.image_thumb_url) ||
    sanitizeImageUrl(pr.image_url);

  return {
    id: barcode ? `off-${barcode}` : `off-${name.toLowerCase().slice(0, 24)}`,
    name,
    brand: brand || undefined,
    barcode: barcode || undefined,
    imageUrl,
    category: inferCategory(pr.categories_tags),
    caloriesPer100g: safeKcal,
    proteinPer100g: safeP,
    carbsPer100g: safeC,
    fatPer100g: safeF,
    fiberPer100g: safeFiber,
    defaultServingGrams: servingGrams,
    servingLabel,
    source: "openfoodfacts",
  };
}
