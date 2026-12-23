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
import { useNutritionStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";

function formatShortDate(dateKey: string, locale: "es" | "en"): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const formatted = new Intl.DateTimeFormat(
    locale === "en" ? "en-US" : "es-ES",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
    }
  ).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function HidratacionPage() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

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
      showFeedback(
        tr(
          "Introduce una cantidad entre 10 y 3000 ml.",
          "Enter an amount between 10 and 3000 ml."
        )
      );
      return;
    }
    addWater(amount, selectedDate);
    showFeedback(
      tr(
        `+${amount} ml añadidos a tu hidratación.`,
        `+${amount} ml added to your hydration.`
      )
    );
  };

  return (
    <AppShell
      activeTab="hidratacion"
      pageTitle={tr("Hidratación", "Hydration")}
      pageSubtitle={tr(
        "Registra el agua que bebes cada día y mantén tu racha",
        "Log your daily water intake and keep your streak alive"
      )}
    >
      <div className="space-y-7">
        {/* Cabecera editorial con foto de agua fresca */}
        <section className="animate-fade-up relative overflow-hidden rounded-[28px] bg-[#00332C] text-white shadow-xl">
          <img
            src="/images/bg-hydration.png"
            alt={tr(
              "Agua fresca con limón y menta",
              "Fresh water with lemon and mint"
            )}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
          <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-44 w-44 text-white/15" />

          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-end sm:p-8">
            <div className="space-y-2.5">
              <Link
                href="/diario"
                className="glass-dark inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-emerald-100 transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{tr("Volver al Diario", "Back to Diary")}</span>
              </Link>
              <h2 className="font-display text-[28px] font-semibold leading-tight sm:text-[38px]">
                {tr("Tu hidratación de ", "Today's ")}
                <span className="italic text-[#C8E7D4]">
                  {tr("hoy", "hydration")}
                </span>
              </h2>
              <p className="text-sm text-emerald-100/90 sm:text-base">
                {formatShortDate(selectedDate, locale)} ·{" "}
                {tr("Meta diaria recomendada:", "Daily target:")}{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {(waterTarget / 1000).toFixed(2)} L ({waterTarget} ml)
                </span>
              </p>
            </div>

            <div className="glass-dark inline-flex items-center gap-2 self-start rounded-full px-4 py-2 font-mono text-base font-bold text-white tabular-nums sm:self-auto">
              <Droplets className="h-5 w-5 text-sky-200" />
              <span>
                {waterPct}% {tr("completado", "completed")}
              </span>
            </div>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className="rounded-2xl border border-[#005036]/25 bg-[#E6F4EC] px-4 py-3 text-sm font-semibold text-[#003825] sm:text-base"
          >
            {feedback}
          </div>
        )}

        {/* Grid principal: Botella interactiva + Racha */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="animate-fade-up-delay-1 card-elevated rounded-[28px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 sm:p-7 lg:col-span-8">
            <div className="flex flex-col items-center gap-7 sm:flex-row">
              <div className="flex shrink-0 flex-col items-center justify-center rounded-3xl border border-[#0F766E]/15 bg-[#0F766E]/6 p-6">
                <AnimatedWaterBottle
                  percent={waterPct}
                  className="h-52 w-32"
                />
                <span className="mt-3 rounded-full bg-white px-3.5 py-1 font-mono text-sm font-bold text-[#0F766E] shadow-xs tabular-nums">
                  {consumedMl} ml
                </span>
              </div>

              <div className="w-full flex-1 space-y-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                    {tr("Consumo acumulado", "Total intake")}
                  </p>
                  <p className="mt-1 font-display text-[36px] font-bold leading-none text-[var(--on-surface)] tabular-nums sm:text-[40px]">
                    {(consumedMl / 1000).toFixed(2)}{" "}
                    <span className="text-lg font-medium text-[var(--on-surface-variant)]">
                      / {(waterTarget / 1000).toFixed(2)} L
                    </span>
                  </p>
                  <p className="mt-2 text-sm font-medium text-[var(--on-surface-variant)] sm:text-base">
                    {remainingMl === 0
                      ? tr(
                          "¡Objetivo diario de hidratación conseguido!",
                          "Daily hydration goal reached!"
                        )
                      : tr(
                          `Te faltan ${remainingMl} ml para completar tu meta recomendada.`,
                          `${remainingMl} ml left to reach your daily goal.`
                        )}
                  </p>
                </div>

                <div className="grid w-full grid-cols-3 gap-1.5 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      addWater(250, selectedDate);
                      showFeedback(
                        tr(
                          "+250 ml (1 vaso) añadido.",
                          "+250 ml (1 glass) added."
                        )
                      );
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[var(--primary-soft)] px-2 text-[13px] font-semibold text-[var(--on-primary-soft)] transition-all hover:bg-[var(--primary)] hover:text-white active:scale-[0.98] sm:px-3 sm:text-[15px]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>250 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addWater(330, selectedDate);
                      showFeedback(
                        tr(
                          "+330 ml añadidos a tu hidratación.",
                          "+330 ml added to your hydration."
                        )
                      );
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[#0F766E] px-2 text-[13px] font-semibold text-white shadow-md ring-2 ring-[#0F766E]/25 transition-all hover:bg-[#0D625B] active:scale-[0.98] sm:px-3 sm:text-[15px]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>330 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addWater(500, selectedDate);
                      showFeedback(
                        tr(
                          "+500 ml (1 botella) añadido.",
                          "+500 ml (1 bottle) added."
                        )
                      );
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-[var(--primary)] px-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-[var(--primary-container)] active:scale-[0.98] sm:px-3 sm:text-[15px]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>500 ml</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      addWater(-250, selectedDate);
                      showFeedback(
                        tr("-250 ml descontados.", "-250 ml removed.")
                      );
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--outline-variant)] bg-white px-4 text-sm font-semibold text-[var(--on-surface)] transition-colors hover:bg-[var(--surface-container-low)] sm:text-base"
                  >
                    <Minus className="h-4 w-4" />
                    <span>-250 ml</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetWater(selectedDate);
                      showFeedback(
                        tr(
                          "Contador de agua reiniciado a 0 ml.",
                          "Water counter reset to 0 ml."
                        )
                      );
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--outline-variant)] bg-white px-4 text-sm font-semibold text-[var(--on-surface-variant)] transition-colors hover:border-[var(--error)] hover:text-[var(--error)] sm:text-base"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{tr("Reiniciar", "Reset")}</span>
                  </button>
                </div>

                <form
                  onSubmit={handleAddCustom}
                  className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)]/70 p-4"
                >
                  <label
                    htmlFor="custom-water-ml"
                    className="mb-2 block text-sm font-bold text-[var(--on-surface)]"
                  >
                    {tr(
                      "Añadir cantidad personalizada (ml)",
                      "Add custom amount (ml)"
                    )}
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="custom-water-ml"
                      type="number"
                      min={10}
                      max={3000}
                      step={10}
                      value={customMl}
                      onChange={(e) => setCustomMl(e.target.value)}
                      placeholder={tr("Ej: 330", "e.g. 330")}
                      className="min-h-[48px] flex-1 rounded-xl border-2 border-[#005036]/30 bg-white px-4 font-mono text-base font-semibold text-[var(--on-surface)] tabular-nums focus:border-[#005036] focus:outline-none focus:ring-4 focus:ring-[#005036]/10"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#0D625B]"
                    >
                      <Droplets className="h-4 w-4" />
                      <span>{tr("Añadir ml", "Add ml")}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </section>

          <section className="animate-fade-up-delay-2 card-elevated flex flex-col items-center justify-between rounded-[28px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 text-center lg:col-span-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                {tr("Constancia diaria", "Daily consistency")}
              </p>
              <h3 className="mt-1 font-display text-[26px] font-semibold text-[var(--on-surface)]">
                {tr("Tu ", "Your active ")}
                <span className="italic text-[var(--accent)]">
                  {tr("racha", "streak")}
                </span>
                {tr(" activa", "")}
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
                  {tr("Mejor racha", "Best streak")}
                </p>
                <p className="mt-1 font-display text-[26px] font-bold text-[var(--on-surface)] tabular-nums">
                  {streak.longestStreak}d
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-container-low)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                  {tr("Días totales", "Total days")}
                </p>
                <p className="mt-1 font-display text-[26px] font-bold text-[var(--on-surface)] tabular-nums">
                  {streak.totalDaysLogged}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
