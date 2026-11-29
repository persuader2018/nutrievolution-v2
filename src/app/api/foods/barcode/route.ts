import { NextRequest, NextResponse } from "next/server";
import {
  normalizeOffProduct,
  OFF_FIELDS,
  OFF_USER_AGENT,
  type RawOffProduct,
} from "../_off";

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCode = (searchParams.get("code") || "").replace(/\D/g, "").trim();

    if (!rawCode || rawCode.length < 6 || rawCode.length > 18) {
      return NextResponse.json(
        {
          found: false,
          error: "Introduce un código de barras EAN válido (6 a 18 dígitos).",
        },
        { status: 400 }
      );
    }

    const endpoints = [
      `https://es.openfoodfacts.org/api/v2/product/${encodeURIComponent(
        rawCode
      )}.json?fields=${OFF_FIELDS}`,
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
        rawCode
      )}.json?fields=${OFF_FIELDS}`,
    ];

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
        if (!res.ok) continue;

        const data = (await res.json()) as {
          status?: number | string;
          product?: RawOffProduct;
        };
        if (data.product) {
          const item = normalizeOffProduct({ ...data.product, code: rawCode });
          if (item) {
            return NextResponse.json({
              found: true,
              code: rawCode,
              product: item,
            });
          }
        }
      } catch {
        // Intentar siguiente endpoint
      } finally {
        clearTimeout(timer);
      }
    }

    return NextResponse.json(
      {
        found: false,
        code: rawCode,
        error: `No se encontró el código ${rawCode} en Open Food Facts. Puedes fotografiar su etiqueta nutricional con IA.`,
      },
      { status: 404 }
    );
  } catch {
    return NextResponse.json(
      {
        found: false,
        error:
          "No se pudo consultar el código de barras en este momento. Inténtalo de nuevo o fotografía la etiqueta nutricional.",
      },
      { status: 200 }
    );
  }
}
