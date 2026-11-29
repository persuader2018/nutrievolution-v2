"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  ImagePlus,
  Maximize2,
  Trash2,
  Share2,
  Droplets,
  Check,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PhotoZoomModal from "@/components/diario/PhotoZoomModal";
import StoriesShareModal from "@/components/diario/StoriesShareModal";
import {
  AnimatedWaterBottle,
  BodyEvolutionIllustration,
  BotanicalCornerOrnament,
  FlameStreakIllustration,
} from "@/components/illustrations/BotanicalArt";
import { useNutritionStore } from "@/lib/store";
import { sumMealEntries } from "@/lib/metabolic";

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const formatted = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

async function compressImageFile(
  file: File,
  maxSide = 900,
  quality = 0.85
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export default function CuerpoPage() {
  const {
    selectedDate,
    profile,
    goals,
    progressPhotos,
    streak,
    getDailyLog,
    setDailyWeight,
    addWater,
    resetWater,
    addProgressPhoto,
    deleteProgressPhoto,
  } = useNutritionStore();

  const [weightInput, setWeightInput] = useState("");
  const [bodyFatInput, setBodyFatInput] = useState("");
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const dayLog = getDailyLog(selectedDate);
  const totals = useMemo(() => sumMealEntries(dayLog.meals), [dayLog.meals]);

  const dayPhoto = useMemo(
    () => progressPhotos.find((p) => p.date === selectedDate) ?? null,
    [progressPhotos, selectedDate]
  );

  const waterTarget = goals.waterMl || 2500;
  const waterPct = Math.min(
    100,
    Math.round((dayLog.water.consumedMl / Math.max(1, waterTarget)) * 100)
  );

  const displayedWeight =
    weightInput !== ""
      ? weightInput
      : dayLog.weightKg !== undefined
        ? String(dayLog.weightKg)
        : "";

  const displayedBodyFat =
    bodyFatInput !== ""
      ? bodyFatInput
      : dayPhoto?.bodyFatPercent !== undefined
        ? String(dayPhoto.bodyFatPercent)
        : "";

  const handleSaveWeight = () => {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isNaN(parsed) && parsed >= 30 && parsed <= 250) {
      const rounded = Math.round(parsed * 10) / 10;
      setDailyWeight(rounded, selectedDate);
      setWeightInput("");
      showToast(`Peso registrado: ${rounded} kg`);
    } else if (weightInput.trim() !== "") {
      showToast("Introduce un peso válido entre 30 y 250 kg.");
    }
  };

  const handleBodyPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.85);
      const parsedWeight = Number(
        (weightInput || String(dayLog.weightKg ?? "")).replace(",", ".")
      );
      const parsedFat = Number(bodyFatInput.replace(",", "."));
      if (dayPhoto) {
        deleteProgressPhoto(dayPhoto.id);
      }
      addProgressPhoto({
        date: selectedDate,
        imageDataUrl: compressed,
        weightKg:
          !Number.isNaN(parsedWeight) && parsedWeight > 0
            ? parsedWeight
            : undefined,
        bodyFatPercent:
          !Number.isNaN(parsedFat) && parsedFat > 0 ? parsedFat : undefined,
        label: "frontal",
      });
      showToast("Foto de progreso guardada en tu dispositivo.");
    } catch {
      showToast("No se pudo procesar la fotografía.");
    }
  };

  return (
    <AppShell
      activeTab="cuerpo"
      pageTitle="Cuerpo e hidratación"
      pageSubtitle="Agua diaria, racha de constancia y seguimiento corporal"
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-[13px] font-semibold text-[var(--inverse-on-surface)] shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <div className="space-y-7">
        {/* Cabecera editorial con foto de hidratación */}
        <section className="animate-fade-up relative overflow-hidden rounded-[28px] bg-[#00332C] text-white shadow-xl">
          <img
            src="/images/bg-hydration.png"
            alt="Hidratación y bienestar corporal"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-44 w-44 text-white/15" />

          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-end sm:p-8">
            <div className="space-y-2">
              <Link
                href="/diario"
                className="glass-dark inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-emerald-100 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Volver al Diario</span>
              </Link>
              <h2 className="font-display text-[28px] font-semibold leading-tight sm:text-[36px]">
                Cuerpo, agua y{" "}
                <span className="italic text-[#C8E7D4]">constancia</span>
              </h2>
              <p className="text-[14px] text-emerald-100/90">
                Fecha activa: {formatShortDate(selectedDate)} · Tus fotos
                corporales se guardan solo en tu dispositivo.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStoriesOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#003825] shadow-md transition-transform hover:-translate-y-0.5 hover:bg-[#E6F4EC]"
            >
              <Share2 className="h-4 w-4" />
              <span>Compartir Stories 9:16</span>
            </button>
          </div>
        </section>

        {/* Grid principal: Hidratación interactiva + Racha diaria */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Hidratación interactiva con AnimatedWaterBottle */}
          <section className="animate-fade-up-delay-1 card-elevated rounded-[26px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                  Hidratación diaria
                </p>
                <h3 className="font-display text-[24px] font-semibold text-[var(--on-surface)]">
                  Tu botella de{" "}
                  <span className="italic text-[#0F766E]">hoy</span>
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-3 py-1 font-mono text-[13px] font-bold text-[#0F766E] tabular-nums">
                <Droplets className="h-4 w-4" />
                {waterPct}%
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
              <div className="flex shrink-0 items-center justify-center rounded-3xl bg-[var(--surface-container-low)] p-5">
                <AnimatedWaterBottle
                  percent={waterPct}
                  className="h-44 w-28"
                />
              </div>

              <div className="w-full flex-1 space-y-4">
                <div>
                  <p className="font-display text-[36px] font-bold leading-none text-[var(--on-surface)] tabular-nums">
                    {(dayLog.water.consumedMl / 1000).toFixed(2)}{" "}
                    <span className="text-[16px] font-medium text-[var(--on-surface-variant)]">
                      / {(waterTarget / 1000).toFixed(2)} L
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--on-surface-variant)]">
                    {dayLog.water.consumedMl >= waterTarget
                      ? "¡Meta de hidratación cumplida!"
                      : `Te faltan ${Math.max(0, waterTarget - dayLog.water.consumedMl)} ml para tu objetivo.`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => addWater(250, selectedDate)}
                    className="min-h-[46px] rounded-2xl bg-[var(--primary-soft)] px-4 text-[14px] font-semibold text-[var(--on-primary-soft)] transition-colors hover:bg-[var(--primary)] hover:text-white"
                  >
                    +250 ml (1 vaso)
                  </button>
                  <button
                    type="button"
                    onClick={() => addWater(500, selectedDate)}
                    className="min-h-[46px] rounded-2xl bg-[var(--primary)] px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[var(--primary-container)]"
                  >
                    +500 ml (botella)
                  </button>
                  <button
                    type="button"
                    onClick={() => addWater(-250, selectedDate)}
                    className="min-h-[44px] rounded-2xl border border-[var(--outline-variant)] bg-white px-4 text-[13px] font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
                  >
                    -250 ml
                  </button>
                  <button
                    type="button"
                    onClick={() => resetWater(selectedDate)}
                    className="min-h-[44px] rounded-2xl border border-[var(--outline-variant)] bg-white px-4 text-[13px] font-semibold text-[var(--outline)] hover:text-[var(--error)]"
                  >
                    Reiniciar (0 ml)
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Racha diaria con FlameStreakIllustration */}
          <section className="animate-fade-up-delay-2 card-elevated flex flex-col items-center justify-between rounded-[26px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 text-center lg:col-span-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                Constancia diaria
              </p>
              <h3 className="font-display text-[24px] font-semibold text-[var(--on-surface)]">
                Tu <span className="italic text-[var(--accent)]">racha</span>{" "}
                activa
              </h3>
            </div>

            <div className="my-4">
              <FlameStreakIllustration
                days={streak.currentStreak}
                className="h-36 w-36"
              />
            </div>

            <div className="grid w-full grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[var(--surface-container-low)] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                  Mejor racha
                </p>
                <p className="mt-1 font-display text-[24px] font-bold text-[var(--on-surface)] tabular-nums">
                  {streak.longestStreak}d
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-container-low)] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                  Días totales
                </p>
                <p className="mt-1 font-display text-[24px] font-bold text-[var(--on-surface)] tabular-nums">
                  {streak.totalDaysLogged}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Registro Corporal + BodyEvolutionIllustration + Foto de progreso */}
        <section className="animate-fade-up-delay-3 rounded-[26px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-lg">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Formulario peso, % grasa y botones de foto */}
            <div className="space-y-5 lg:col-span-7">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                  Seguimiento físico
                </p>
                <h3 className="font-display text-[26px] font-semibold text-[var(--on-surface)]">
                  Registro{" "}
                  <span className="italic text-[var(--primary)]">corporal</span>
                </h3>
                <p className="mt-1 text-[13px] text-[var(--on-surface-variant)]">
                  Actualiza tu peso y porcentaje de grasa corporal para ver tu
                  curva real en Evolución.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    Peso actual (kg)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={displayedWeight}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder={String(profile.weightKg)}
                      className="min-h-[46px] w-full rounded-xl border border-[var(--outline-variant)] px-3.5 font-mono text-[15px] font-semibold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveWeight}
                      aria-label="Guardar peso"
                      className="inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-white hover:bg-[var(--primary-container)]"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    % Grasa corporal (opcional)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={displayedBodyFat}
                    onChange={(e) => setBodyFatInput(e.target.value)}
                    placeholder="Ej: 16,5"
                    className="min-h-[46px] w-full rounded-xl border border-[var(--outline-variant)] px-3.5 font-mono text-[15px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Inputs ocultos cámara / galería */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleBodyPhotoChange(e)}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleBodyPhotoChange(e)}
                className="hidden"
              />

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-5 text-[14px] font-semibold text-white hover:bg-[var(--primary-container)] sm:flex-none"
                >
                  <Camera className="h-4 w-4" />
                  <span>Hacer foto de progreso</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-5 text-[14px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)] sm:flex-none"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--primary)]" />
                  <span>Subir de galería</span>
                </button>
              </div>
            </div>

            {/* Columna visual: Foto del día o BodyEvolutionIllustration */}
            <div className="lg:col-span-5">
              {dayPhoto && dayPhoto.imageDataUrl.trim() ? (
                <div className="overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-3">
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        url: dayPhoto.imageDataUrl,
                        title: `Foto corporal · ${formatShortDate(selectedDate)}`,
                      })
                    }
                    className="group relative block w-full overflow-hidden rounded-2xl"
                  >
                    <img
                      src={dayPhoto.imageDataUrl}
                      alt="Foto de progreso corporal del día"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="glass-dark absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold">
                      <Maximize2 className="h-3.5 w-3.5" />
                      Ampliar
                    </span>
                  </button>
                  <div className="mt-3 flex items-center justify-between px-1">
                    <span className="text-[12px] font-medium text-[var(--on-surface-variant)]">
                      Guardada solo en local
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteProgressPhoto(dayPhoto.id);
                        showToast("Foto corporal eliminada.");
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-[var(--error)] hover:bg-[var(--error-container)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)]/75 p-6 text-center">
                  <BodyEvolutionIllustration className="h-40 w-44" />
                  <p className="mt-3 font-display text-[17px] font-semibold text-[var(--on-surface)]">
                    Tu evolución visual privada
                  </p>
                  <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-[var(--on-surface-variant)]">
                    Sube una foto para compararla después en la sección de
                    Evolución con el deslizador Antes / Después.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <StoriesShareModal
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
        dateLabel={formatShortDate(selectedDate)}
        totals={totals}
        goals={goals}
        weightKg={dayLog.weightKg}
        bodyFatPercent={dayPhoto?.bodyFatPercent}
        bodyPhotoUrl={dayPhoto?.imageDataUrl}
      />

      <PhotoZoomModal
        imageUrl={zoomPhoto?.url ?? null}
        title={zoomPhoto?.title}
        onClose={() => setZoomPhoto(null)}
      />
    </AppShell>
  );
}
