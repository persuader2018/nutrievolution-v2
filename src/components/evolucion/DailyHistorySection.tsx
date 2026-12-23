"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Droplets,
  Scale,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";
import {
  formatSpanishDateFull,
  type DaySummaryRecord,
} from "./evolutionUtils";
import type { ProgressPhoto } from "@/types/nutrition";

interface DailyHistorySectionProps {
  days: DaySummaryRecord[];
  periodLabel: string;
}

export default function DailyHistorySection({
  days,
  periodLabel,
}: DailyHistorySectionProps) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const router = useRouter();
  const {
    setSelectedDate,
    deleteDailyLog,
  } = useNutritionStore();

  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(
    null
  );
  const [zoomPhoto, setZoomPhoto] = useState<ProgressPhoto | null>(null);

  useEffect(() => {
    if (!zoomPhoto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setZoomPhoto(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomPhoto]);

  const activeDays = [...days]
    .filter(
      (d) =>
        d.mealCount > 0 ||
        d.waterMl > 0 ||
        typeof d.weightKg === "number" ||
        typeof d.bodyFatPercent === "number" ||
        d.photos.length > 0
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  function handleOpenInDiary(date: string) {
    setSelectedDate(date);
    router.push("/diario");
  }

  function handleDeleteDay(day: DaySummaryRecord) {
    deleteDailyLog(day.date);
    setConfirmDeleteDate(null);
  }

  return (
    <>
      <section
        aria-labelledby="daily-history-heading"
        className="bg-surface-lowest rounded-3xl p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="daily-history-heading"
              className="font-display text-2xl font-semibold text-on-surface"
            >
              {tr("Historial ", "Day-by-day ")}
              <span className="italic text-primary">
                {tr("día a día", "history")}
              </span>
            </h2>
            <p className="text-sm text-on-surface-variant mt-0.5">
              {activeDays.length}{" "}
              {activeDays.length === 1
                ? tr("día con actividad", "active day")
                : tr("días con actividad", "active days")}{" "}
              {tr("en", "in")} {periodLabel.toLowerCase()}
            </p>
          </div>
        </div>

        {activeDays.length === 0 ? (
          <div className="rounded-2xl bg-surface-low/60 border border-dashed border-outline-variant p-8 text-center">
            <p className="text-sm text-on-surface-variant">
              {tr(
                "No hay registros en este periodo. Empieza añadiendo comidas en tu Diario o cambia el filtro de fechas.",
                "No logs in this period. Start by adding meals in your Diary or change the date filter."
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDays.map((day) => {
              const isConfirming = confirmDeleteDate === day.date;
              return (
                <article
                  key={day.date}
                  className="card-elevated rounded-2xl bg-surface-low/80 border border-outline-variant/60 p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  {/* Fecha y peso */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-base text-on-surface capitalize">
                        {formatSpanishDateFull(day.date, locale)}
                      </h3>
                      <span className="text-xs text-on-surface-variant">
                        {day.mealCount}{" "}
                        {day.mealCount === 1
                          ? tr("comida", "meal")
                          : tr("comidas", "meals")}
                        {day.waterMl > 0
                          ? ` · ${(day.waterMl / 1000).toFixed(2)} L ${tr("agua", "water")}`
                          : ""}
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft font-mono text-xs font-bold tabular-nums shrink-0">
                      {day.calories} kcal
                    </span>
                  </div>

                  {/* Macros + Biométricos */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                    <span className="px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-macro-protein font-semibold">
                      P {day.protein}g
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-macro-carbs font-semibold">
                      C {day.carbs}g
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-macro-fat font-semibold">
                      {locale === "en" ? "F" : "G"} {day.fat}g
                    </span>
                    {typeof day.weightKg === "number" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-on-surface font-semibold">
                        <Scale className="w-3 h-3 text-primary" aria-hidden="true" />
                        {day.weightKg} kg
                      </span>
                    )}
                    {typeof day.bodyFatPercent === "number" && (
                      <span className="px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-on-surface-variant font-semibold">
                        {day.bodyFatPercent}% {tr("grasa", "fat")}
                      </span>
                    )}
                    {day.waterMl > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-lowest border border-outline-variant/60 text-on-surface-variant">
                        <Droplets className="w-3 h-3 text-primary" aria-hidden="true" />
                        {day.waterMl} ml
                      </span>
                    )}
                  </div>

                  {/* Miniaturas de fotos de progreso ampliables */}
                  {day.photos.some(
                    (p) => Boolean(p.imageDataUrl && p.imageDataUrl.trim())
                  ) && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {day.photos
                        .filter((photo) =>
                          Boolean(photo.imageDataUrl && photo.imageDataUrl.trim())
                        )
                        .map((photo) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setZoomPhoto(photo)}
                            aria-label={tr(
                              `Ampliar foto del ${day.date}`,
                              `Enlarge photo from ${day.date}`
                            )}
                            className="group relative w-20 h-20 rounded-xl overflow-hidden border border-outline-variant shrink-0 cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.imageDataUrl}
                              alt={tr(`Progreso ${day.date}`, `Progress ${day.date}`)}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                            />
                            <span className="absolute inset-0 bg-on-surface/0 group-hover:bg-on-surface/25 transition-colors flex items-center justify-center">
                              <ZoomIn
                                className="w-4 h-4 text-on-primary opacity-0 group-hover:opacity-100 transition-opacity"
                                aria-hidden="true"
                              />
                            </span>
                          </button>
                        ))}
                    </div>
                  )}

                  {/* Acciones del día */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/50">
                    <button
                      type="button"
                      onClick={() => handleOpenInDiary(day.date)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-surface-lowest border border-outline-variant text-on-surface text-xs font-semibold hover:bg-primary-soft hover:text-on-primary-soft hover:border-primary/30 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      <span>{tr("Abrir en Diario", "Open in Diary")}</span>
                    </button>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteDay(day)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-error text-on-error text-xs font-semibold cursor-pointer"
                        >
                          {tr("Confirmar", "Confirm")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDate(null)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-surface-lowest border border-outline-variant text-xs font-semibold text-on-surface cursor-pointer"
                        >
                          {tr("Cancelar", "Cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDate(day.date)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl text-error hover:bg-error-container/70 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tr("Borrar día", "Delete day")}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal de zoom de foto */}
      {zoomPhoto && zoomPhoto.imageDataUrl.trim() && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr("Foto de progreso ampliada", "Enlarged progress photo")}
          className="fixed inset-0 z-50 bg-on-surface/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-surface-lowest rounded-3xl overflow-hidden shadow-botanical-elevated animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomPhoto(null)}
              aria-label={tr("Cerrar foto", "Close photo")}
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-surface-lowest/95 text-on-surface flex items-center justify-center shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomPhoto.imageDataUrl}
              alt={tr(
                `Foto de progreso del ${zoomPhoto.date}`,
                `Progress photo from ${zoomPhoto.date}`
              )}
              className="w-full max-h-[75vh] object-contain bg-surface-low"
            />
            <div className="p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-display font-bold text-on-surface capitalize">
                {formatSpanishDateFull(zoomPhoto.date, locale)}
              </span>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                {typeof zoomPhoto.weightKg === "number"
                  ? `${zoomPhoto.weightKg} kg`
                  : ""}
                {typeof zoomPhoto.weightKg === "number" &&
                typeof zoomPhoto.bodyFatPercent === "number"
                  ? " · "
                  : ""}
                {typeof zoomPhoto.bodyFatPercent === "number"
                  ? `${zoomPhoto.bodyFatPercent}% ${tr("grasa", "fat")}`
                  : ""}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
