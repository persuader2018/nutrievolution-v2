"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Columns2,
  SlidersHorizontal,
} from "lucide-react";
import { useNutritionStore } from "@/lib/store";
import { formatSpanishDateFull } from "./evolutionUtils";

function daysBetween(dateA: string, dateB: string): number {
  const tA = new Date(`${dateA}T12:00:00Z`).getTime();
  const tB = new Date(`${dateB}T12:00:00Z`).getTime();
  return Math.round(Math.abs(tB - tA) / 86400000);
}

export default function BeforeAfterComparator() {
  const { progressPhotos } = useNutritionStore();

  const sortedPhotos = useMemo(() => {
    return progressPhotos
      .filter((p) => Boolean(p.imageDataUrl && p.imageDataUrl.trim()))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.createdAt.localeCompare(b.createdAt)
      );
  }, [progressPhotos]);

  const [beforeId, setBeforeId] = useState<string>("");
  const [afterId, setAfterId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"side" | "slider">("side");
  const [sliderPos, setSliderPos] = useState<number>(50);

  const effectiveBefore = useMemo(() => {
    if (sortedPhotos.length < 2) return null;
    return (
      sortedPhotos.find((p) => p.id === beforeId) ?? sortedPhotos[0]
    );
  }, [sortedPhotos, beforeId]);

  const effectiveAfter = useMemo(() => {
    if (sortedPhotos.length < 2) return null;
    return (
      sortedPhotos.find((p) => p.id === afterId) ??
      sortedPhotos[sortedPhotos.length - 1]
    );
  }, [sortedPhotos, afterId]);

  if (sortedPhotos.length < 2 || !effectiveBefore || !effectiveAfter) {
    return (
      <section
        aria-labelledby="comparator-heading"
        className="bg-surface-lowest rounded-3xl p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="comparator-heading"
              className="font-display text-2xl font-semibold text-on-surface"
            >
              Comparador visual{" "}
              <span className="italic text-primary">Antes / Después</span>
            </h2>
            <p className="text-sm text-on-surface-variant mt-0.5">
              Compara tu progreso corporal real entre dos fechas lado a lado o
              con deslizador interactivo.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface-low text-on-surface-variant text-xs font-semibold shrink-0 font-mono tabular-nums">
            {sortedPhotos.length} / 2 fotos
          </span>
        </div>

        <div className="rounded-2xl bg-surface-low/80 border border-dashed border-outline-variant p-6 sm:p-8 flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
            <Camera className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="font-display text-base font-bold text-on-surface">
            {sortedPhotos.length === 0
              ? "Aún no has guardado fotos de progreso"
              : "Te falta 1 foto más para activar el comparador"}
          </h3>
          <p className="text-sm text-on-surface-variant max-w-md">
            Tus fotografías se almacenan de forma privada en tu navegador.
            Guarda al menos 2 fotos desde el Diario para comparar cambios de
            peso y % de grasa.
          </p>
          <Link
            href="/diario/cuerpo"
            className="mt-1 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-all duration-150"
          >
            <span>Añadir foto en Cuerpo y Progreso</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  const deltaDays = daysBetween(effectiveBefore.date, effectiveAfter.date);
  const weightDelta =
    typeof effectiveBefore.weightKg === "number" &&
    typeof effectiveAfter.weightKg === "number"
      ? Math.round((effectiveAfter.weightKg - effectiveBefore.weightKg) * 10) /
        10
      : null;
  const fatDelta =
    typeof effectiveBefore.bodyFatPercent === "number" &&
    typeof effectiveAfter.bodyFatPercent === "number"
      ? Math.round(
          (effectiveAfter.bodyFatPercent - effectiveBefore.bodyFatPercent) * 10
        ) / 10
      : null;

  return (
    <section
      aria-labelledby="comparator-heading"
      className="bg-surface-lowest rounded-3xl p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="comparator-heading"
            className="font-display text-xl font-bold text-on-surface"
          >
            Comparador visual Antes / Después
          </h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Selecciona dos fechas de tu galería privada para ver la evolución.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-surface-container rounded-full p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("side")}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === "side"
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lado a lado</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === "slider"
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Deslizador</span>
          </button>
        </div>
      </div>

      {/* Selectores de fechas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-on-surface-variant">
            Foto Antes
          </span>
          <select
            value={effectiveBefore.id}
            onChange={(e) => setBeforeId(e.target.value)}
            className="min-h-[44px] rounded-xl bg-surface-low border border-outline-variant px-3.5 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          >
            {sortedPhotos.map((p) => (
              <option key={p.id} value={p.id}>
                {formatSpanishDateFull(p.date)}
                {typeof p.weightKg === "number" ? ` · ${p.weightKg} kg` : ""}
                {typeof p.bodyFatPercent === "number"
                  ? ` · ${p.bodyFatPercent}%`
                  : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-on-surface-variant">
            Foto Después
          </span>
          <select
            value={effectiveAfter.id}
            onChange={(e) => setAfterId(e.target.value)}
            className="min-h-[44px] rounded-xl bg-surface-low border border-outline-variant px-3.5 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          >
            {sortedPhotos.map((p) => (
              <option key={p.id} value={p.id}>
                {formatSpanishDateFull(p.date)}
                {typeof p.weightKg === "number" ? ` · ${p.weightKg} kg` : ""}
                {typeof p.bodyFatPercent === "number"
                  ? ` · ${p.bodyFatPercent}%`
                  : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Resumen de deltas */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-3 py-1.5 rounded-full bg-surface-low text-on-surface text-xs font-semibold font-mono tabular-nums">
          {deltaDays} {deltaDays === 1 ? "día" : "días"} de diferencia
        </span>
        {weightDelta !== null && (
          <span className="px-3 py-1.5 rounded-full bg-primary-soft text-on-primary-soft text-xs font-semibold font-mono tabular-nums">
            Peso: {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
          </span>
        )}
        {fatDelta !== null && (
          <span className="px-3 py-1.5 rounded-full bg-tertiary-container text-on-tertiary-container text-xs font-semibold font-mono tabular-nums">
            Grasa: {fatDelta > 0 ? `+${fatDelta}` : fatDelta}%
          </span>
        )}
      </div>

      {/* Visualización */}
      {viewMode === "side" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl overflow-hidden border border-outline-variant/70 bg-surface-low">
            <div className="relative h-72 sm:h-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={effectiveBefore.imageDataUrl}
                alt={`Foto antes del ${effectiveBefore.date}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-lowest/95 text-on-surface text-xs font-semibold shadow-sm">
                Antes · {formatSpanishDateFull(effectiveBefore.date)}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between text-xs font-mono tabular-nums text-on-surface-variant">
              <span>
                {typeof effectiveBefore.weightKg === "number"
                  ? `${effectiveBefore.weightKg} kg`
                  : "Peso no registrado"}
              </span>
              <span>
                {typeof effectiveBefore.bodyFatPercent === "number"
                  ? `${effectiveBefore.bodyFatPercent}% grasa`
                  : ""}
              </span>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-primary/30 bg-surface-low">
            <div className="relative h-72 sm:h-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={effectiveAfter.imageDataUrl}
                alt={`Foto después del ${effectiveAfter.date}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold shadow-sm">
                Después · {formatSpanishDateFull(effectiveAfter.date)}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between text-xs font-mono tabular-nums text-on-surface-variant">
              <span>
                {typeof effectiveAfter.weightKg === "number"
                  ? `${effectiveAfter.weightKg} kg`
                  : "Peso no registrado"}
              </span>
              <span>
                {typeof effectiveAfter.bodyFatPercent === "number"
                  ? `${effectiveAfter.bodyFatPercent}% grasa`
                  : ""}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="relative rounded-2xl overflow-hidden border border-outline-variant bg-surface-low h-80 sm:h-96 select-none">
            {/* Imagen Después (fondo completo) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={effectiveAfter.imageDataUrl}
              alt={`Foto después del ${effectiveAfter.date}`}
              className="absolute inset-0 w-full h-full object-cover"
            />
            {/* Imagen Antes (recortada según sliderPos) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={effectiveBefore.imageDataUrl}
                alt={`Foto antes del ${effectiveBefore.date}`}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Línea divisoria */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-surface-lowest shadow-md pointer-events-none"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-surface-lowest text-primary shadow-md border border-primary/30 flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>

            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-lowest/90 text-on-surface text-xs font-semibold">
              Antes · {effectiveBefore.date}
            </span>
            <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold">
              Después · {effectiveAfter.date}
            </span>
          </div>

          <input
            type="range"
            min={5}
            max={95}
            value={sliderPos}
            aria-label="Deslizador de comparación Antes y Después"
            onChange={(e) => setSliderPos(Number(e.target.value))}
            className="w-full accent-[#005036] cursor-pointer"
          />
        </div>
      )}
    </section>
  );
}
