"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  Calendar,
  Camera,
  Check,
  HeartPulse,
  Image as ImageIcon,
  Loader2,
  Scale,
  Share2,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore, formatDateKey } from "@/lib/store";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { isNativeHealthConnectAvailable } from "@/lib/healthConnect";
import { compressImageFile } from "@/components/ia/imageUtils";
import { BodyEvolutionIllustration } from "@/components/illustrations/BotanicalArt";
import StoriesShareModal from "@/components/diario/StoriesShareModal";
import PhotoZoomModal from "@/components/diario/PhotoZoomModal";
import CameraCaptureModal from "@/components/shared/CameraCaptureModal";
import { formatSpanishDateFull } from "./evolutionUtils";
import type { MacroTotals } from "@/types/nutrition";

function parseDecimal(raw: string): number | null {
  const cleaned = raw.replace(",", ".").trim();
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? Math.round(val * 10) / 10 : null;
}

export default function BodyLogCard() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const {
    hydrated,
    selectedDate,
    dailyLogs,
    progressPhotos,
    goals,
    setDailyWeight,
    setDailyBodyFat,
    addProgressPhoto,
    deleteProgressPhoto,
    syncBodyFromHealthConnect,
  } = useNutritionStore();

  const isNativeApp = useIsNativeAndroidApp();
  const nativeHealthAvailable = hydrated && isNativeHealthConnectAvailable();
  const [syncingHealth, setSyncingHealth] = useState(false);

  const [logDate, setLogDate] = useState<string>(
    () => selectedDate || formatDateKey(new Date())
  );

  const dayLog = dailyLogs[logDate];
  const dayPhotos = useMemo(
    () =>
      progressPhotos.filter(
        (p) => p.date === logDate && Boolean(p.imageDataUrl && p.imageDataUrl.trim())
      ),
    [progressPhotos, logDate]
  );
  const latestPhoto = dayPhotos[0] ?? null;

  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const [bodyFatDraft, setBodyFatDraft] = useState<string | null>(null);

  const storedWeight = dayLog?.weightKg ?? latestPhoto?.weightKg;
  const storedBodyFat = dayLog?.bodyFatPercent ?? latestPhoto?.bodyFatPercent;

  const weightInput =
    weightDraft !== null
      ? weightDraft
      : typeof storedWeight === "number"
        ? String(storedWeight)
        : "";
  const bodyFatInput =
    bodyFatDraft !== null
      ? bodyFatDraft
      : typeof storedBodyFat === "number"
        ? String(storedBodyFat)
        : "";
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const galleryRef = useRef<HTMLInputElement | null>(null);

  function handleDateChange(nextDate: string) {
    if (!nextDate) return;
    setLogDate(nextDate);
    setSavedFeedback(null);
    setPhotoError(null);
    setWeightDraft(null);
    setBodyFatDraft(null);
  }

  function handleSaveMetrics() {
    const parsedWeight = parseDecimal(weightInput);
    const parsedFat = parseDecimal(bodyFatInput);

    if (parsedWeight !== null) {
      setDailyWeight(parsedWeight, logDate);
      setWeightDraft(null);
    }
    if (parsedFat !== null) {
      setDailyBodyFat(parsedFat, logDate);
      setBodyFatDraft(null);
    }

    // Si ya hay foto ese día y el usuario actualiza peso o % grasa, actualizamos los metadatos de la foto
    if (latestPhoto && (parsedWeight !== null || parsedFat !== null)) {
      const existingDataUrl = latestPhoto.imageDataUrl;
      const existingLabel = latestPhoto.label;
      deleteProgressPhoto(latestPhoto.id);
      addProgressPhoto({
        date: logDate,
        imageDataUrl: existingDataUrl,
        weightKg: parsedWeight ?? latestPhoto.weightKg,
        bodyFatPercent: parsedFat ?? latestPhoto.bodyFatPercent,
        label: existingLabel,
      });
    }

    setSavedFeedback(tr("Datos corporales guardados", "Body metrics saved"));
    setTimeout(() => setSavedFeedback(null), 2600);
  }

  function saveCapturedBodyPhoto(dataUrl: string) {
    setPhotoError(null);
    const parsedWeight = parseDecimal(weightInput);
    const parsedFat = parseDecimal(bodyFatInput);

    if (parsedWeight !== null) {
      setDailyWeight(parsedWeight, logDate);
    }
    if (parsedFat !== null) {
      setDailyBodyFat(parsedFat, logDate);
    }

    addProgressPhoto({
      date: logDate,
      imageDataUrl: dataUrl,
      weightKg: parsedWeight ?? dayLog?.weightKg,
      bodyFatPercent: parsedFat ?? dayLog?.bodyFatPercent,
      label: "frontal",
    });

    setSavedFeedback(tr("Foto de progreso guardada", "Progress photo saved"));
    setTimeout(() => setSavedFeedback(null), 2600);
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file, 900, 0.86);
      saveCapturedBodyPhoto(compressed.dataUrl);
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : tr("No se pudo procesar la fotografía.", "Could not process the photo.")
      );
    }
  }

  const dayTotals: MacroTotals = useMemo(() => {
    const meals = dayLog?.meals ?? [];
    return meals.reduce(
      (acc, m) => ({
        calories: Math.round(acc.calories + m.calories),
        protein: Math.round((acc.protein + m.protein) * 10) / 10,
        carbs: Math.round((acc.carbs + m.carbs) * 10) / 10,
        fat: Math.round((acc.fat + m.fat) * 10) / 10,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [dayLog]);

  const effectiveWeight =
    parseDecimal(weightInput) ?? dayLog?.weightKg ?? latestPhoto?.weightKg;
  const effectiveBodyFat =
    parseDecimal(bodyFatInput) ??
    dayLog?.bodyFatPercent ??
    latestPhoto?.bodyFatPercent;

  async function handleImportFromHealthConnect() {
    setSyncingHealth(true);
    setSavedFeedback(null);
    try {
      const res = await syncBodyFromHealthConnect();
      if (res?.ok && Array.isArray(res.metrics) && res.metrics.length > 0) {
        setWeightDraft(null);
        setBodyFatDraft(null);
      }
      const message =
        res && typeof res === "object" && "message" in res && res.message
          ? res.message
          : tr(
              "Peso y % grasa traídos de Health Connect",
              "Weight and body fat % imported from Health Connect"
            );
      setSavedFeedback(message);
      setTimeout(() => setSavedFeedback(null), 3200);
    } finally {
      setSyncingHealth(false);
    }
  }

  return (
    <>
      <section
        aria-labelledby="body-log-heading"
        className="card-elevated bg-surface-lowest rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-outline-variant/70 shadow-botanical flex flex-col gap-3 sm:gap-5 animate-fade-up"
      >
        {/* Cabecera + Selector de fecha en una sola línea en móvil */}
        <div className="flex flex-row items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <div className="min-w-0">
              <span className="hidden sm:block text-xs font-semibold uppercase tracking-wider text-primary">
                {tr("Seguimiento físico privado", "Private body tracking")}
              </span>
              <h2
                id="body-log-heading"
                className="font-display text-lg sm:text-xl font-semibold text-on-surface leading-tight"
              >
                {tr("Registro corporal de ", "Body log for ")}
                <span className="italic text-primary">{tr("hoy", "today")}</span>
              </h2>
            </div>

            {nativeHealthAvailable && (
              <button
                type="button"
                disabled={syncingHealth}
                onClick={handleImportFromHealthConnect}
                className="min-h-[34px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-primary-soft border border-primary/25 text-on-primary-soft text-xs font-semibold hover:bg-secondary-container transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {syncingHealth ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <HeartPulse className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                )}
                <span>{tr("Health Connect", "Health Connect")}</span>
              </button>
            )}
          </div>

          <label className="flex shrink-0 items-center gap-1.5">
            <Calendar className="hidden sm:block w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span className="sr-only">
              {tr("Fecha del registro corporal", "Body log date")}
            </span>
            <input
              type="date"
              value={logDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="h-9 sm:h-11 rounded-xl border-2 border-[#005036]/30 bg-white px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold text-on-surface focus:border-[#005036] focus:ring-4 focus:ring-[#005036]/10 focus:outline-none"
            />
          </label>
        </div>

        {/* Grid 2 columnas: Campos Peso/% Grasa + Foto de progreso */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 items-start">
          {/* Columna izquierda: Inputs en 2 columnas también en móvil */}
          <div className="lg:col-span-6 flex flex-col gap-2.5 sm:gap-4">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs sm:text-sm font-semibold text-on-surface inline-flex items-center gap-1 truncate">
                  <Scale className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">{tr("Peso (kg)", "Weight (kg)")}</span>
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={tr("Ej: 74,5", "e.g., 74.5")}
                  value={weightInput}
                  onChange={(e) => setWeightDraft(e.target.value)}
                  onBlur={handleSaveMetrics}
                  className="h-10 sm:h-12 w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3 text-sm sm:text-base font-mono font-semibold text-on-surface placeholder:text-outline focus:border-[#005036] focus:ring-4 focus:ring-[#005036]/10 focus:outline-none transition-all"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs sm:text-sm font-semibold text-on-surface inline-flex items-center gap-1 truncate">
                  <Activity className="w-3.5 h-3.5 text-tertiary shrink-0" aria-hidden="true" />
                  <span className="truncate">{tr("% Grasa", "Body fat %")}</span>
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={tr("Ej: 15,2", "e.g., 15.2")}
                  value={bodyFatInput}
                  onChange={(e) => setBodyFatDraft(e.target.value)}
                  onBlur={handleSaveMetrics}
                  className="h-10 sm:h-12 w-full rounded-xl border-2 border-[#005036]/30 bg-white px-3 text-sm sm:text-base font-mono font-semibold text-on-surface placeholder:text-outline focus:border-[#005036] focus:ring-4 focus:ring-[#005036]/10 focus:outline-none transition-all"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveMetrics}
                className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-semibold shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{tr("Guardar medidas", "Save metrics")}</span>
              </button>

              {savedFeedback && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  {savedFeedback}
                </span>
              )}
            </div>

            {/* Resumen del análisis del día seleccionado */}
            <div className="rounded-xl sm:rounded-2xl bg-surface-low px-3 py-2 sm:p-4 border border-outline-variant/60 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="text-xs sm:text-sm font-semibold text-on-surface">
                {tr("Resumen del día", "Daily summary")}
              </span>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-mono tabular-nums">
                <span className="font-bold text-primary">
                  {dayTotals.calories}/{goals.calories} kcal
                </span>
                <span className="text-macro-protein font-semibold">
                  P {dayTotals.protein}g
                </span>
                <span className="text-macro-carbs font-semibold">
                  C {dayTotals.carbs}g
                </span>
                <span className="text-macro-fat font-semibold">
                  {locale === "en" ? "F" : "G"} {dayTotals.fat}g
                </span>
              </div>
            </div>
          </div>

          {/* Columna derecha: Foto corporal de progreso */}
          <div className="lg:col-span-6 flex flex-col gap-2.5 sm:gap-3.5">
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelected}
              className="hidden"
              aria-label={tr("Subir foto corporal desde galería", "Upload body photo from gallery")}
            />

            {latestPhoto && latestPhoto.imageDataUrl.trim() ? (
              <div className="relative rounded-2xl overflow-hidden border border-outline-variant bg-surface-low">
                <button
                  type="button"
                  onClick={() => setZoomUrl(latestPhoto.imageDataUrl)}
                  aria-label={tr("Ampliar foto corporal", "Enlarge body photo")}
                  className="group block w-full h-28 sm:h-56 relative cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={latestPhoto.imageDataUrl}
                    alt={tr(
                      `Foto de progreso corporal del ${logDate}`,
                      `Body progress photo from ${logDate}`
                    )}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute bottom-2 left-2 glass-dark px-2.5 py-1 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tr("Ampliar", "Enlarge")}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteProgressPhoto(latestPhoto.id)}
                  aria-label={tr("Borrar foto de progreso", "Delete progress photo")}
                  className="glass-light absolute top-2 right-2 min-h-[34px] px-2.5 py-1 rounded-full text-error text-xs font-semibold inline-flex items-center gap-1 hover:bg-error-container cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr("Borrar", "Delete")}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl sm:rounded-2xl border-2 border-dashed border-[#005036]/25 bg-surface-low/70 p-2.5 sm:p-4 flex items-center gap-3 min-h-0">
                <BodyEvolutionIllustration className="w-10 h-10 sm:w-16 sm:h-16 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-display text-sm sm:text-base font-semibold text-on-surface">
                    {tr("Foto corporal de progreso", "Body progress photo")}
                  </p>
                  <p className="text-xs text-on-surface-variant leading-snug">
                    {tr(
                      "100% privada en tu dispositivo para comparar tu evolución.",
                      "100% private on your device to compare your progress."
                    )}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="min-h-[40px] sm:min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-low text-on-surface border-2 border-[#005036]/25 text-xs sm:text-sm font-semibold hover:bg-surface-container transition-all cursor-pointer"
              >
                <Camera className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>{tr("Hacer foto", "Take photo")}</span>
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="min-h-[40px] sm:min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-low text-on-surface border-2 border-[#005036]/25 text-xs sm:text-sm font-semibold hover:bg-surface-container transition-all cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>{tr("Galería", "Gallery")}</span>
              </button>
            </div>

            {photoError && (
              <p role="alert" className="text-xs sm:text-sm font-medium text-error">
                {photoError}
              </p>
            )}
          </div>
        </div>

        {/* Botón protagonista: Compartir foto con análisis del día (visible en móvil y web) */}
        <div className="pt-2 border-t border-outline-variant/60">
          <button
            type="button"
            onClick={() => setStoriesOpen(true)}
            className="w-full min-h-[42px] sm:min-h-[52px] px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#005036] via-[#0F6B4B] to-[#005036] text-white font-bold text-xs sm:text-sm shadow-md hover:brightness-105 transition-all duration-150 active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#FDE68A] shrink-0" aria-hidden="true" />
            <span>
              {tr(
                "Compartir foto con análisis del día",
                "Share photo with daily summary"
              )}
            </span>
          </button>
        </div>
      </section>

      <StoriesShareModal
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
        dateLabel={formatSpanishDateFull(logDate, locale)}
        totals={dayTotals}
        goals={goals}
        weightKg={effectiveWeight}
        bodyFatPercent={effectiveBodyFat}
        bodyPhotoUrl={latestPhoto?.imageDataUrl}
      />

      <PhotoZoomModal
        imageUrl={zoomUrl}
        title={`${tr("Progreso corporal", "Body progress")} · ${formatSpanishDateFull(logDate, locale)}`}
        onClose={() => setZoomUrl(null)}
      />

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={saveCapturedBodyPhoto}
        defaultFacingMode="environment"
        maxDimension={900}
        title={tr("Foto corporal de progreso", "Body progress photo")}
      />
    </>
  );
}
