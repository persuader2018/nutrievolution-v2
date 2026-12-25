"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, ScanBarcode, Search, Plus, Loader2 } from "lucide-react";
import type { FoodItem } from "@/types/nutrition";
import { useI18n } from "@/lib/i18n";

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onSelectFood: (food: FoodItem, grams: number) => void;
}

function toSafeFinite(val: unknown, fallback = 0, min = 0, max = 5000): number {
  const n =
    typeof val === "number"
      ? val
      : typeof val === "string"
        ? Number(val.replace(",", "."))
        : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeScannedFood(raw: Partial<FoodItem>, code: string): FoodItem {
  const protein = Math.round(toSafeFinite(raw.proteinPer100g, 0, 0, 100) * 10) / 10;
  const carbs = Math.round(toSafeFinite(raw.carbsPer100g, 0, 0, 100) * 10) / 10;
  const fat = Math.round(toSafeFinite(raw.fatPer100g, 0, 0, 100) * 10) / 10;
  const computedKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const calories = Math.round(
    toSafeFinite(raw.caloriesPer100g, computedKcal, 0, 950)
  );
  const defaultServingGrams = Math.round(
    toSafeFinite(raw.defaultServingGrams, 100, 5, 2000)
  );
  const fiber =
    raw.fiberPer100g !== undefined
      ? Math.round(toSafeFinite(raw.fiberPer100g, 0, 0, 100) * 10) / 10
      : undefined;

  return {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `off_${code || Date.now()}`,
    name:
      typeof raw.name === "string" && raw.name.trim()
        ? raw.name.trim()
        : `Producto ${code}`,
    brand:
      typeof raw.brand === "string" && raw.brand.trim()
        ? raw.brand.trim()
        : undefined,
    barcode:
      typeof raw.barcode === "string" && raw.barcode.trim()
        ? raw.barcode.trim()
        : code || undefined,
    imageUrl:
      typeof raw.imageUrl === "string" && raw.imageUrl.trim()
        ? raw.imageUrl.trim()
        : undefined,
    category: raw.category || "otros",
    caloriesPer100g: calories,
    proteinPer100g: protein,
    carbsPer100g: carbs,
    fatPer100g: fat,
    fiberPer100g: fiber,
    defaultServingGrams,
    servingLabel:
      typeof raw.servingLabel === "string" && raw.servingLabel.trim()
        ? raw.servingLabel.trim()
        : `Ración (${defaultServingGrams}g)`,
    source: raw.source || "openfoodfacts",
  };
}

export default function BarcodeScannerModal({
  open,
  onClose,
  onSelectFood,
}: BarcodeScannerModalProps) {
  const { locale } = useI18n();
  const tr = useCallback(
    (es: string, en: string) => (locale === "en" ? en : es),
    [locale]
  );

  const [manualCode, setManualCode] = useState("");
  const [status, setStatus] = useState<string>(
    locale === "en"
      ? "Point the camera at the barcode or enter the EAN manually."
      : "Apunta la cámara al código de barras o introduce el EAN manualmente."
  );
  const [loading, setLoading] = useState(false);
  const [foundFood, setFoundFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState<string>("100");
  const [closing, setClosing] = useState(false);

  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
    getState?: () => number;
  } | null>(null);
  const isRunningRef = useRef(false);
  const stoppingPromiseRef = useRef<Promise<void> | null>(null);
  const handledRef = useRef(false);

  const stopScannerSafely = useCallback(async () => {
    if (stoppingPromiseRef.current) {
      try {
        await stoppingPromiseRef.current;
      } catch {
        // ignorar
      }
      return;
    }

    const activeScanner = scannerRef.current;
    if (!activeScanner) {
      isRunningRef.current = false;
      return;
    }

    const job = (async () => {
      try {
        if (isRunningRef.current) {
          isRunningRef.current = false;
          await activeScanner.stop().catch(() => {});
        }
      } catch {
        // ignorar si ya estaba detenida
      }
      try {
        activeScanner.clear();
      } catch {
        // ignorar si el DOM ya se desmontó
      } finally {
        scannerRef.current = null;
        isRunningRef.current = false;
        stoppingPromiseRef.current = null;
      }
    })();

    stoppingPromiseRef.current = job;
    try {
      await job;
    } catch {
      // nunca lanzar excepción al desmontar
    }
  }, []);

  const lookupBarcode = useCallback(async (code: string) => {
    const clean = code.replace(/\D/g, "").trim();
    if (clean.length < 6) {
      setStatus("Introduce un código de barras válido (mínimo 6 dígitos).");
      return;
    }
    setLoading(true);
    setFoundFood(null);
    setStatus(`Buscando producto ${clean} en Open Food Facts...`);
    try {
      const res = await fetch(
        `/api/foods/barcode?code=${encodeURIComponent(clean)}`
      );
      const data = (await res.json()) as {
        food?: Partial<FoodItem>;
        product?: Partial<FoodItem>;
        error?: string;
      };
      const rawItem = data.food ?? data.product;
      if (!res.ok || !rawItem) {
        setStatus(
          data.error ||
            "No encontramos ese código en Open Food Facts. Prueba a buscarlo por nombre."
        );
        return;
      }
      const sanitized = sanitizeScannedFood(rawItem, clean);
      setFoundFood(sanitized);
      setGrams(String(sanitized.defaultServingGrams || 100));
      setStatus("Producto encontrado. Revisa los gramos y añádelo al diario.");
    } catch {
      setStatus("Error de conexión al consultar Open Food Facts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      void stopScannerSafely();
      return;
    }

    let cancelled = false;
    handledRef.current = false;
    setClosing(false);
    setFoundFood(null);
    setManualCode("");
    setStatus("Iniciando cámara para escanear código de barras...");

    async function startCamera() {
      await stopScannerSafely();
      if (cancelled) return;

      const readerEl = document.getElementById("nutrievolution-barcode-reader");
      if (!readerEl) return;

      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;
        const Html5Qrcode = mod.Html5Qrcode;
        const scanner = new Html5Qrcode("nutrievolution-barcode-reader");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 240, height: 140 } },
          (decodedText: string) => {
            if (cancelled || handledRef.current) return;
            const clean = String(decodedText || "").trim();
            if (!clean) return;
            handledRef.current = true;
            setManualCode(clean);
            void stopScannerSafely().then(() => {
              if (!cancelled) {
                void lookupBarcode(clean);
              }
            });
          },
          () => {
            // frame sin código detectado
          }
        );

        if (cancelled) {
          isRunningRef.current = true;
          await stopScannerSafely();
          return;
        }
        isRunningRef.current = true;
        setStatus("Cámara activa. Enfoca el código de barras del envase.");
      } catch {
        isRunningRef.current = false;
        scannerRef.current = null;
        if (!cancelled) {
          setStatus(
            "No se pudo activar la cámara (permisos o dispositivo). Puedes escribir el código EAN abajo."
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      void stopScannerSafely();
    };
  }, [open, lookupBarcode, stopScannerSafely]);

  const handleCloseSafe = async () => {
    if (closing) return;
    setClosing(true);
    await stopScannerSafely();
    onClose();
  };

  const handleConfirmAdd = async () => {
    if (!foundFood || closing) return;
    setClosing(true);
    const safeGrams = Math.round(toSafeFinite(grams, 100, 1, 2000));
    const safeFood = sanitizeScannedFood(foundFood, foundFood.barcode || "");
    await stopScannerSafely();
    onSelectFood(safeFood, safeGrams);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181D1A]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-modal-title"
    >
      <div className="animate-fade-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical-elevated">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5 text-[var(--primary)]" />
            <h2
              id="barcode-modal-title"
              className="font-display text-base sm:text-lg font-bold text-[var(--on-surface)]"
            >
              {tr("Escáner de código de barras", "Barcode scanner")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleCloseSafe()}
            aria-label={tr("Cerrar escáner", "Close scanner")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenedor de cámara */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)]">
          <div
            id="nutrievolution-barcode-reader"
            className="min-h-[210px] w-full"
          />
        </div>

        <p className="mt-3 text-sm text-[var(--on-surface-variant)]">
          {status}
        </p>

        {/* Entrada manual EAN */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handledRef.current = true;
            void stopScannerSafely().then(() => lookupBarcode(manualCode));
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={tr("Ej: 8480000105301", "e.g. 8480000105301")}
            className="min-h-[44px] flex-1 rounded-xl border-2 border-[#005036]/30 bg-white px-3 font-mono text-base tabular-nums focus:border-[#005036] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            {tr("Buscar", "Search")}
          </button>
        </form>

        {/* Resultado encontrado */}
        {foundFood && (
          <div className="mt-4 rounded-2xl border border-[var(--secondary-container)] bg-[var(--primary-soft)]/60 p-4">
            <div className="flex items-start gap-3">
              {foundFood.imageUrl && foundFood.imageUrl.trim() && (
                <img
                  src={foundFood.imageUrl}
                  alt={foundFood.name}
                  className="h-14 w-14 shrink-0 rounded-xl border border-[var(--outline-variant)] object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="whitespace-normal break-words font-display text-base font-bold leading-snug text-[var(--on-surface)]">
                  {foundFood.name}
                </p>
                {foundFood.brand && (
                  <p className="whitespace-normal break-words text-sm text-[var(--on-surface-variant)]">
                    {foundFood.brand}
                  </p>
                )}
                <p className="mt-1.5 font-mono text-xs text-[var(--on-surface-variant)] tabular-nums">
                  {tr("Por 100g:", "Per 100g:")} {foundFood.caloriesPer100g} kcal · P{" "}
                  {foundFood.proteinPer100g}g · C {foundFood.carbsPer100g}g ·{" "}
                  {tr("G", "F")} {foundFood.fatPer100g}g
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label
                htmlFor="barcode-grams-input"
                className="text-sm font-semibold text-[var(--on-surface)]"
              >
                {tr("Cantidad (g):", "Amount (g):")}
              </label>
              <input
                id="barcode-grams-input"
                type="number"
                min={1}
                max={2000}
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                className="min-h-[42px] w-24 rounded-lg border-2 border-[#005036]/30 bg-white px-2.5 font-mono text-base font-bold tabular-nums"
              />
              <button
                type="button"
                disabled={closing}
                onClick={() => void handleConfirmAdd()}
                className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-container)] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {tr("Añadir", "Add")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
