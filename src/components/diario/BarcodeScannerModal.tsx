"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, ScanBarcode, Search, Plus, Loader2 } from "lucide-react";
import type { FoodItem } from "@/types/nutrition";

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onSelectFood: (food: FoodItem, grams: number) => void;
}

export default function BarcodeScannerModal({
  open,
  onClose,
  onSelectFood,
}: BarcodeScannerModalProps) {
  const [manualCode, setManualCode] = useState("");
  const [status, setStatus] = useState<string>(
    "Apunta la cámara al código de barras o introduce el EAN manualmente."
  );
  const [loading, setLoading] = useState(false);
  const [foundFood, setFoundFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState<string>("100");
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );

  const lookupBarcode = async (code: string) => {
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
        food?: FoodItem;
        product?: FoodItem;
        error?: string;
      };
      const item = data.food ?? data.product;
      if (!res.ok || !item) {
        setStatus(
          data.error ||
            "No encontramos ese código en Open Food Facts. Prueba a buscarlo por nombre."
        );
        return;
      }
      setFoundFood(item);
      setGrams(String(item.defaultServingGrams || 100));
      setStatus("Producto encontrado. Revisa los gramos y añádelo al diario.");
    } catch {
      setStatus("Error de conexión al consultar Open Food Facts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setFoundFood(null);
    setManualCode("");
    setStatus("Iniciando cámara para escanear código de barras...");

    async function startCamera() {
      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;
        const Html5Qrcode = mod.Html5Qrcode;
        const scanner = new Html5Qrcode("nutrievolution-barcode-reader");
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 240, height: 140 } },
          async (decodedText: string) => {
            if (cancelled) return;
            try {
              await scanner.stop();
            } catch {
              // ignorar si ya se detuvo
            }
            setManualCode(decodedText);
            void lookupBarcode(decodedText);
          },
          () => {
            // frame sin código detectado
          }
        );
        if (!cancelled) {
          setStatus("Cámara activa. Enfoca el código de barras del envase.");
        }
      } catch {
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
      const activeScanner = scannerRef.current;
      scannerRef.current = null;
      if (activeScanner) {
        activeScanner
          .stop()
          .then(() => activeScanner.clear())
          .catch(() => {});
      }
    };
  }, [open]);

  if (!open) return null;

  const parsedGrams = Math.max(1, Number(grams) || 100);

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
              className="font-display text-[19px] font-bold text-[var(--on-surface)]"
            >
              Escáner de código de barras
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar escáner"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenedor de cámara */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)]">
          <div id="nutrievolution-barcode-reader" className="min-h-[210px] w-full" />
        </div>

        <p className="mt-3 text-[13px] text-[var(--on-surface-variant)]">
          {status}
        </p>

        {/* Entrada manual EAN */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupBarcode(manualCode);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Ej: 8480000105301"
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Buscar
          </button>
        </form>

        {/* Resultado encontrado */}
        {foundFood && (
          <div className="mt-4 rounded-2xl border border-[var(--secondary-container)] bg-[var(--primary-soft)]/60 p-4">
            <p className="font-display text-[15px] font-bold text-[var(--on-surface)]">
              {foundFood.name}
            </p>
            {foundFood.brand && (
              <p className="text-[12px] text-[var(--on-surface-variant)]">
                {foundFood.brand}
              </p>
            )}
            <p className="mt-2 font-mono text-[12px] text-[var(--on-surface-variant)] tabular-nums">
              Por 100g: {foundFood.caloriesPer100g} kcal · P{" "}
              {foundFood.proteinPer100g}g · C {foundFood.carbsPer100g}g · G{" "}
              {foundFood.fatPer100g}g
            </p>

            <div className="mt-3 flex items-center gap-2">
              <label className="text-[12px] font-semibold text-[var(--on-surface)]">
                Cantidad (g):
              </label>
              <input
                type="number"
                min={1}
                max={2000}
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                className="min-h-[40px] w-24 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-2.5 font-mono text-[14px] tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  onSelectFood(foundFood, parsedGrams);
                  onClose();
                }}
                className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)]"
              >
                <Plus className="h-4 w-4" />
                Añadir
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
