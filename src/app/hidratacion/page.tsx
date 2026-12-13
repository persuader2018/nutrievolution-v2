"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Droplets, Plus, Minus, RotateCcw } from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  AnimatedWaterBottle,
  BotanicalCornerOrnament,
  FlameStreakIllustration,
} from "@/components/illustrations/BotanicalArt";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { useNutritionStore } from "@/lib/store";

export default function HidratacionPage() {
  const isNativeApp = useIsNativeAndroidApp();
  const { selectedDate, goals, streak, getDailyLog, addWater, resetWater } =
    useNutritionStore();

  const [customMl, setCustomMl] = useState("330");
  const [feedback, setFeedback] = useState<string | null>(null);

  const dayLog = getDailyLog(selectedDate);
  const waterTarget = goals.waterMl || 2500;
  const consumedMl = dayLog.water.consumedMl;
  const waterPct = Math.min(
    100,
    Math.round((consumedMl / Math.max(1, waterTarget)) * 100)
  );
  const remainingMl = Math.max(0, waterTarget - consumedMl);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(customMl.replace(",", ".")));
    if (Number.isNaN(amount) || amount <= 0 || amount > 3000) {
      showFeedback("Introduce una cantidad entre 10 y 3000 ml.");
      return;
    }
    addWater(amount, selectedDate);
    showFeedback(`+${amount} ml añadidos a tu hidratación.`);
  };

  return (
    <AppShell
      activeTab="hidratacion"
      pageTitle="Hidratación"
      pageSubtitle="Registra el agua que bebes cada día y mantén tu racha"
    >
      <div className={isNativeApp ? "space-y-3" : "space-y-7"}>
        {/* Cabecera editorial con foto de agua fresca */}
        <section
          className={`animate-fade-up relative overflow-hidden bg-[#00332C] text-white shadow-xl ${
            isNativeApp ? "rounded-[20px]" : "rounded-[28px]"
          }`}
        >
          <img
            src="/images/bg-hydration.png"
            alt="Agua fresca con limón y menta"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-44 w-44 text-white/15" />

          <div
            className={`relative z-10 flex justify-between ${
              isNativeApp
                ? "flex-row items-center gap-2 p-3.5"
                : "flex-col gap-4 p-6 sm:flex-row sm:items-end sm:p-8"
            }`}
          >
            <div className={isNativeApp ? "space-y-0.5 min-w-0" : "space-y-2.5"}>
              {!isNativeApp && (
                <Link
                  href="/diario"
                  className="glass-dark inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-emerald-100 transition-colors hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Volver al Diario</span>
                </Link>
              )}
              <h2
                className={`font-display font-semibold leading-tight ${
                  isNativeApp ? "text-[20px]" : "text-[30px] sm:text-[38px]"
                }`}
              >
                Tu hidratación de{" "}
                <span className="italic text-[#C8E7D4]">hoy</span>
              </h2>
              <p
                className={`text-emerald-100/90 ${
                  isNativeApp ? "text-xs truncate" : "text-sm sm:text-base"
                }`}
              >
                Meta:{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {(waterTarget / 1000).toFixed(2)} L ({waterTarget} ml)
                </span>
              </p>
            </div>

            <div
              className={`glass-dark inline-flex items-center gap-1.5 shrink-0 rounded-full font-mono font-bold text-white tabular-nums ${
                isNativeApp
                  ? "px-3 py-1.5 text-xs"
                  : "self-start px-4 py-2 text-base sm:self-auto"
              }`}
            >
              <Droplets className={isNativeApp ? "h-4 w-4 text-sky-200" : "h-5 w-5 text-sky-200"} />
              <span>{waterPct}%</span>
            </div>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className="rounded-2xl border border-[#005036]/25 bg-[#E6F4EC] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#003825]"
          >
            {feedback}
          </div>
        )}

        {/* Grid principal: Botella interactiva (+ Racha solo en web) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Botella SVG interactiva + botones grandes táctiles + cantidad personalizada */}
          <section
            className={`animate-fade-up-delay-1 card-elevated border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] ${
              isNativeApp
                ? "rounded-[22px] p-3.5 lg:col-span-12"
                : "rounded-[28px] p-6 sm:p-7 lg:col-span-8"
            }`}
          >
            <div
              className={`flex items-center ${
                isNativeApp ? "flex-col gap-3.5" : "flex-col gap-7 sm:flex-row"
              }`}
            >
              {isNativeApp ? (
                <div className="flex w-full items-center gap-4">
                  <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-[#0F766E]/15 bg-[#0F766E]/6 p-3">
                    <AnimatedWaterBottle
                      percent={waterPct}
                      className="h-28 w-18"
                    />
                    <span className="mt-1.5 rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#0F766E] shadow-xs tabular-nums">
                      {consumedMl} ml
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                      Consumo acumulado
                    </p>
                    <p className="font-display text-[30px] font-bold leading-none text-[var(--on-surface)] tabular-nums">
                      {(consumedMl / 1000).toFixed(2)}{" "}
                      <span className="text-sm font-medium text-[var(--on-surface-variant)]">
                        / {(waterTarget / 1000).toFixed(2)} L
                      </span>
                    </p>
                    <p className="text-xs font-medium text-[var(--on-surface-variant)]">
                      {remainingMl === 0
                        ? "¡Objetivo diario conseguido!"
                        : `Te faltan ${remainingMl} ml para completar tu meta.`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex shrink-0 flex-col items-center justify-center rounded-3xl border border-[#0F766E]/15 bg-[#0F766E]/6 p-6">
                  <AnimatedWaterBottle
                    percent={waterPct}
                    className="h-52 w-32"
                  />
                  <span className="mt-3 rounded-full bg-white px-3.5 py-1 font-mono text-sm font-bold text-[#0F766E] shadow-xs tabular-nums">
                    {consumedMl} ml
                  </span>
                </div>
              )}

              <div className={`w-full flex-1 ${isNativeApp ? "space-y-2.5" : "space-y-5"}`}>
                {!isNativeApp && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                      Consumo acumulado
                    </p>
                    <p className="mt-1 font-display text-[40px] font-bold leading-none text-[var(--on-surface)] tabular-nums">
                      {(consumedMl / 1000).toFixed(2)}{" "}
                      <span className="text-lg font-medium text-[var(--on-surface-variant)]">
                        / {(waterTarget / 1000).toFixed(2)} L
                      </span>
                    </p>
                    <p className="mt-2 text-sm font-medium text-[var(--on-surface-variant)] sm:text-base">
                      {remainingMl === 0
                        ? "¡Objetivo diario de hidratación conseguido!"
                        : `Te faltan ${remainingMl} ml para completar tu meta recomendada.`}
                    </p>
                  </div>
                )}

                {/* Botones táctiles calibrados para 360px (+250 ml, +330 ml por defecto, +500 ml) */}
                <div className="grid w-full grid-cols-3 gap-1.5 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      addWater(250, selectedDate);
                      showFeedback("+250 ml (1 vaso) añadido.");
                    }}
                    className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[var(--primary-soft)] px-2 text-[13px] font-semibold text-[var(--on-primary-soft)] transition-all hover:bg-[var(--primary)] hover:text-white active:scale-[0.98] sm:px-3 sm:text-[15px] ${
                      isNativeApp ? "min-h-[40px]" : "min-h-[48px]"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>250 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addWater(330, selectedDate);
                      showFeedback("+330 ml añadidos a tu hidratación.");
                    }}
                    className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[#0F766E] px-2 text-[13px] font-semibold text-white shadow-md ring-2 ring-[#0F766E]/25 transition-all hover:bg-[#0D625B] active:scale-[0.98] sm:px-3 sm:text-[15px] ${
                      isNativeApp ? "min-h-[40px]" : "min-h-[48px]"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>330 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addWater(500, selectedDate);
                      showFeedback("+500 ml (1 botella) añadido.");
                    }}
                    className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[var(--primary)] px-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-[var(--primary-container)] active:scale-[0.98] sm:px-3 sm:text-[15px] ${
                      isNativeApp ? "min-h-[40px]" : "min-h-[48px]"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>500 ml</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      addWater(-250, selectedDate);
                      showFeedback("-250 ml descontados.");
                    }}
                    className={`inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--outline-variant)] bg-white px-4 text-sm font-semibold text-[var(--on-surface)] transition-colors hover:bg-[var(--surface-container-low)] sm:text-base ${
                      isNativeApp ? "min-h-[40px]" : "min-h-[48px]"
                    }`}
                  >
                    <Minus className="h-4 w-4" />
                    <span>-250 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetWater(selectedDate);
                      showFeedback("Contador de agua reiniciado a 0 ml.");
                    }}
                    className={`inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--outline-variant)] bg-white px-4 text-sm font-semibold text-[var(--on-surface-variant)] transition-colors hover:border-[var(--error)] hover:text-[var(--error)] sm:text-base ${
                      isNativeApp ? "min-h-[40px]" : "min-h-[48px]"
                    }`}
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                {/* Campo bien marcado para cantidad personalizada */}
                <form
                  onSubmit={handleAddCustom}
                  className={`rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)]/70 ${
                    isNativeApp ? "p-3" : "p-4"
                  }`}
                >
                  <label
                    htmlFor="custom-water-ml"
                    className={`block font-bold text-[var(--on-surface)] ${
                      isNativeApp ? "mb-1.5 text-xs" : "mb-2 text-sm"
                    }`}
                  >
                    Añadir cantidad personalizada (ml)
                  </label>
                  <div className={`flex gap-2 ${isNativeApp ? "flex-row" : "flex-col gap-2.5 sm:flex-row"}`}>
                    <input
                      id="custom-water-ml"
                      type="number"
                      min={10}
                      max={3000}
                      step={10}
                      value={customMl}
                      onChange={(e) => setCustomMl(e.target.value)}
                      placeholder="Ej: 330"
                      className={`min-w-0 flex-1 rounded-xl border-2 border-[#005036]/30 bg-white px-3.5 font-mono text-base font-semibold text-[var(--on-surface)] tabular-nums focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10 ${
                        isNativeApp ? "min-h-[42px]" : "min-h-[48px] px-4"
                      }`}
                    />
                    <button
                      type="submit"
                      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 font-semibold text-white shadow-sm transition-colors hover:bg-[#0D625B] ${
                        isNativeApp ? "min-h-[42px] text-sm" : "min-h-[48px] px-5 text-base"
                      }`}
                    >
                      <Droplets className="h-4 w-4" />
                      <span>Añadir ml</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </section>

          {/* Racha diaria (solo visible en web; oculta en app Android) */}
          {!isNativeApp && (
            <section className="animate-fade-up-delay-2 card-elevated flex flex-col items-center justify-between rounded-[28px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 text-center lg:col-span-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  Constancia diaria
                </p>
                <h3 className="mt-1 font-display text-[26px] font-semibold text-[var(--on-surface)]">
                  Tu <span className="italic text-[var(--accent)]">racha</span>{" "}
                  activa
                </h3>
              </div>

              <div className="my-5">
                <FlameStreakIllustration
                  days={streak.currentStreak}
                  className="h-40 w-40"
                />
              </div>

              <div className="grid w-full grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[var(--surface-container-low)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                    Mejor racha
                  </p>
                  <p className="mt-1 font-display text-[26px] font-bold text-[var(--on-surface)] tabular-nums">
                    {streak.longestStreak}d
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface-container-low)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                    Días totales
                  </p>
                  <p className="mt-1 font-display text-[26px] font-bold text-[var(--on-surface)] tabular-nums">
                    {streak.totalDaysLogged}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
