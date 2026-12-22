"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Beef,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crown,
  Download,
  Droplet,
  Flame,
  History,
  Scale,
  TrendingUp,
  Wheat,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import InteractiveSvgChart from "@/components/evolucion/InteractiveSvgChart";
import BodyLogCard from "@/components/evolucion/BodyLogCard";
import WeeklyCoachCard from "@/components/evolucion/WeeklyCoachCard";
import {
  computePeriodAnalytics,
  exportPeriodToCsv,
  type EvolutionViewMode,
} from "@/components/evolucion/evolutionUtils";
import {
  BotanicalCornerOrnament,
  FlameStreakIllustration,
} from "@/components/illustrations/BotanicalArt";
import { formatDateKey, useNutritionStore } from "@/lib/store";

const SHOW_WEEKLY_COACH = false;

export default function EvolucionPage() {
  const { dailyLogs, progressPhotos, goals, streak } = useNutritionStore();

  const [viewMode, setViewMode] = useState<EvolutionViewMode>("daily");
  const [offset, setOffset] = useState<number>(0);

  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 13);
    return formatDateKey(d);
  }, []);
  const defaultTo = useMemo(() => formatDateKey(new Date()), []);

  const [customFrom, setCustomFrom] = useState<string>(defaultFrom);
  const [customTo, setCustomTo] = useState<string>(defaultTo);
  const [showCustomRange, setShowCustomRange] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      computePeriodAnalytics({
        mode: viewMode,
        offset,
        customFrom,
        customTo,
        dailyLogs,
        progressPhotos,
      }),
    [viewMode, offset, customFrom, customTo, dailyLogs, progressPhotos]
  );

  const validPhotosCount = useMemo(
    () =>
      progressPhotos.filter((p) => Boolean(p.imageDataUrl && p.imageDataUrl.trim()))
        .length,
    [progressPhotos]
  );

  const totalHistoryDays = useMemo(() => {
    const keys = new Set<string>([
      ...Object.keys(dailyLogs),
      ...progressPhotos.map((p) => p.date),
    ]);
    return keys.size;
  }, [dailyLogs, progressPhotos]);

  function selectPresetMode(next: "daily" | "weekly" | "monthly") {
    setViewMode(next);
    setOffset(0);
    setShowCustomRange(false);
  }

  function applyCustomRange(fromVal: string, toVal: string) {
    setCustomFrom(fromVal);
    setCustomTo(toVal);
    if (fromVal && toVal) {
      setViewMode("custom");
    }
  }

  async function handleExportPeriod() {
    const res = await exportPeriodToCsv(analytics.daysInRange);
    setExportToast(res.message);
    setTimeout(() => {
      setExportToast((prev) => (prev === res.message ? null : prev));
    }, 3200);
  }

  const headerActions = (
    <button
      type="button"
      onClick={() => void handleExportPeriod()}
      aria-label="Exportar resumen del periodo"
      className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-lowest border border-outline-variant text-on-surface text-xs font-semibold hover:bg-surface-low transition-colors cursor-pointer"
    >
      <Download className="w-4 h-4 text-primary" aria-hidden="true" />
      <span className="hidden sm:inline">Exportar</span>
    </button>
  );

  return (
    <AppShell activeTab="evolucion" headerActions={headerActions}>
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-6">
        {exportToast && (
          <div
            role="status"
            className="rounded-2xl bg-primary-soft border border-primary/25 px-4 py-3 text-sm font-semibold text-on-primary-soft shadow-botanical animate-fade-up"
          >
            {exportToast}
          </div>
        )}
        {/* Cabecera con foto de fondo + Barra de filtros cristal */}
        <section className="relative overflow-hidden rounded-3xl shadow-botanical-elevated animate-fade-up">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/bg-botanical-hero.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="hero-scrim absolute inset-0 bg-gradient-to-br from-[#00291B]/92 via-[#003F2A]/82 to-[#005036]/65" />
          <BotanicalCornerOrnament className="pointer-events-none absolute -top-3 -right-3 w-44 h-44 text-[#D9F2E4]/20" />

          <div className="relative px-6 py-7 sm:px-8 sm:py-8 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[#E6F4EC] text-xs sm:text-sm font-semibold">
                  Seguimiento corporal y tendencias
                </span>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight mt-2.5 leading-tight">
                  Registro corporal y{" "}
                  <span className="italic text-[#FDE68A]">evolución</span>
                </h1>
                <p className="text-base text-[#E2F2E9]/95 mt-1.5 max-w-xl">
                  Registra tu peso, % grasa y foto de progreso, compártela con
                  tu análisis del día y sigue todas tus gráficas.
                </p>
              </div>
            </div>

            {/* Barra de filtros en cápsula cristal */}
            <div className="glass-dark rounded-2xl p-3 sm:p-3.5 flex flex-col gap-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center gap-1 bg-white/10 rounded-full p-1"
                    role="tablist"
                    aria-label="Granularidad de evolución"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "daily"}
                      onClick={() => selectPresetMode("daily")}
                      className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer ${
                        viewMode === "daily"
                          ? "bg-white text-[#003221] shadow-sm"
                          : "text-white/85 hover:text-white"
                      }`}
                    >
                      Diaria
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "weekly"}
                      onClick={() => selectPresetMode("weekly")}
                      className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer ${
                        viewMode === "weekly"
                          ? "bg-white text-[#003221] shadow-sm"
                          : "text-white/85 hover:text-white"
                      }`}
                    >
                      Semanal
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "monthly"}
                      onClick={() => selectPresetMode("monthly")}
                      className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer ${
                        viewMode === "monthly"
                          ? "bg-white text-[#003221] shadow-sm"
                          : "text-white/85 hover:text-white"
                      }`}
                    >
                      Mensual
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCustomRange((prev) => !prev)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      viewMode === "custom" || showCustomRange
                        ? "bg-[#FDE68A] text-[#002D1E] border-[#FDE68A]"
                        : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                    }`}
                  >
                    <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Desde / Hasta</span>
                  </button>
                </div>

                {/* Navegación Ant. / Sig. */}
                {viewMode !== "custom" && (
                  <div className="flex items-center justify-between sm:justify-end gap-2 bg-white/10 rounded-full px-2 py-1">
                    <button
                      type="button"
                      onClick={() => setOffset((o) => o - 1)}
                      className="min-h-[38px] px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Ant.</span>
                    </button>
                    <div className="text-center px-2">
                      <span className="text-xs font-bold text-white block">
                        {analytics.periodTitle}
                      </span>
                      <span className="text-[11px] text-[#C8E7D4]">
                        {analytics.periodSubtitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOffset((o) => o + 1)}
                      className="min-h-[38px] px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>Sig.</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {/* Filtro Desde / Hasta */}
              {(showCustomRange || viewMode === "custom") && (
                <div className="pt-3 border-t border-white/15 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#D5EAE0]">
                      Desde
                    </span>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) =>
                        applyCustomRange(e.target.value, customTo)
                      }
                      className="min-h-[42px] rounded-xl bg-white/95 text-on-surface border border-white/40 px-3 py-1.5 text-sm focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#D5EAE0]">
                      Hasta
                    </span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) =>
                        applyCustomRange(customFrom, e.target.value)
                      }
                      className="min-h-[42px] rounded-xl bg-white/95 text-on-surface border border-white/40 px-3 py-1.5 text-sm focus:outline-none"
                    />
                  </label>
                  {viewMode === "custom" && (
                    <button
                      type="button"
                      onClick={() => selectPresetMode("daily")}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-semibold cursor-pointer"
                    >
                      Volver a semana actual
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Registro corporal de hoy + Compartir foto con análisis del día */}
        <BodyLogCard />

        {/* 2 accesos limpios a subpáginas de Evolución */}
        <section
          aria-label="Herramientas de evolución"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Link
            href="/evolucion/comparador"
            className="card-elevated group rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#002D1E] via-[#00442D] to-[#005538] text-white border border-white/10 shadow-botanical flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#FDE68A]/20 border border-[#FDE68A]/35 text-[#FDE68A] flex items-center justify-center shrink-0">
                <Columns2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F59E0B]/25 text-[#FDE68A] text-[11px] font-bold uppercase tracking-wider">
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  Función PRO · {validPhotosCount}{" "}
                  {validPhotosCount === 1 ? "foto" : "fotos"}
                </span>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-white mt-1.5 leading-snug">
                  Comparador de fotos + Análisis Físico IA
                </h2>
                <p className="text-xs sm:text-sm text-[#D5EAE0] mt-0.5">
                  Compara Antes y Después y recibe tu plan de entrenamiento
                  personalizado con IA.
                </p>
              </div>
            </div>
            <span className="w-10 h-10 rounded-full bg-white/15 group-hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors">
              <ArrowRight className="w-5 h-5 text-[#FDE68A]" aria-hidden="true" />
            </span>
          </Link>

          <Link
            href="/evolucion/historial"
            className="card-elevated group rounded-3xl p-5 sm:p-6 bg-surface-lowest border border-outline-variant/70 shadow-botanical flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <History className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-low text-on-surface-variant text-xs font-semibold">
                  {totalHistoryDays}{" "}
                  {totalHistoryDays === 1 ? "día guardado" : "días guardados"}
                </span>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-on-surface mt-1.5 leading-snug">
                  Historial día a día
                </h2>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                  Revisa tus registros diarios, amplía tus fotos de progreso o
                  abre cualquier día en el Diario.
                </p>
              </div>
            </div>
            <span className="w-10 h-10 rounded-full bg-surface-low group-hover:bg-primary-soft text-primary flex items-center justify-center shrink-0 transition-colors">
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </span>
          </Link>
        </section>

        {/* Tarjetas de resumen global */}
        <section
          aria-label="Resumen global del periodo"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="card-elevated animate-fade-up bg-surface-lowest rounded-3xl p-5 border border-outline-variant/60 shadow-botanical flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-on-surface-variant">
                Constancia y racha
              </span>
              <span className="font-display text-3xl font-semibold text-on-surface tabular-nums">
                {analytics.loggedDaysCount}{" "}
                <span className="text-base font-normal text-on-surface-variant">
                  {analytics.loggedDaysCount === 1 ? "día" : "días"}
                </span>
              </span>
              <span className="text-sm text-on-surface-variant">
                Mejor racha: {streak.longestStreak} d
              </span>
            </div>
            <FlameStreakIllustration
              days={streak.currentStreak}
              className="w-14 h-14 shrink-0"
            />
          </div>

          <div className="card-elevated animate-fade-up-delay-1 bg-surface-lowest rounded-3xl p-5 border border-outline-variant/60 shadow-botanical flex flex-col justify-between gap-1">
            <span className="text-sm font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-primary" aria-hidden="true" />
              Media calorías
            </span>
            <span className="font-display text-3xl font-semibold text-primary tabular-nums">
              {analytics.avgCalories}
              <span className="text-base font-normal ml-1">kcal</span>
            </span>
            <span className="text-sm text-on-surface-variant tabular-nums">
              Meta: {goals.calories} kcal/día
            </span>
          </div>

          <div className="card-elevated animate-fade-up-delay-2 bg-surface-lowest rounded-3xl p-5 border border-outline-variant/60 shadow-botanical flex flex-col justify-between gap-1">
            <span className="text-sm font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <TrendingUp
                className="w-4 h-4 text-macro-protein"
                aria-hidden="true"
              />
              Media diaria macros
            </span>
            <span className="font-display text-xl font-semibold text-on-surface tabular-nums mt-0.5">
              <span className="text-macro-protein">{analytics.avgProtein}P</span>{" "}
              · <span className="text-macro-carbs">{analytics.avgCarbs}C</span>{" "}
              · <span className="text-macro-fat">{analytics.avgFat}G</span>
            </span>
            <span className="text-sm text-on-surface-variant">
              Gramos medios diarios
            </span>
          </div>

          <div className="card-elevated animate-fade-up-delay-3 bg-surface-lowest rounded-3xl p-5 border border-outline-variant/60 shadow-botanical flex flex-col justify-between gap-1">
            <span className="text-sm font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-primary" aria-hidden="true" />
              Peso promedio
            </span>
            <span className="font-display text-3xl font-semibold text-on-surface tabular-nums">
              {analytics.avgWeightKg !== null
                ? `${analytics.avgWeightKg}`
                : "--"}
              {analytics.avgWeightKg !== null && (
                <span className="text-base font-normal ml-1">kg</span>
              )}
            </span>
            <span className="text-sm text-on-surface-variant tabular-nums">
              {analytics.weightDeltaKg !== null
                ? `${analytics.weightDeltaKg > 0 ? "+" : ""}${analytics.weightDeltaKg} kg en periodo`
                : "Sin variación registrada"}
            </span>
          </div>
        </section>

        {/* 6 Gráficas SVG Interactivas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <InteractiveSvgChart
            title="1. Calorías vs. objetivo"
            subtitle={analytics.periodSubtitle}
            headlineValue={`${analytics.avgCalories} kcal/día`}
            goalLabel={`Meta: ${goals.calories} kcal`}
            unit="kcal"
            type="bar"
            data={analytics.caloriesSeries}
            color="#005036"
            overGoalColor="#B45309"
            goalValue={goals.calories}
            icon={<Flame className="w-5 h-5 text-primary" aria-hidden="true" />}
          />

          <InteractiveSvgChart
            title="2. Peso corporal"
            subtitle={analytics.periodSubtitle}
            headlineValue={
              analytics.latestWeightKg !== null
                ? `${analytics.latestWeightKg} kg`
                : "Sin registros"
            }
            goalLabel={
              analytics.weightDeltaKg !== null
                ? `Variación: ${analytics.weightDeltaKg > 0 ? "+" : ""}${analytics.weightDeltaKg} kg`
                : "Tendencia en kg"
            }
            unit="kg"
            type="line"
            data={analytics.weightSeries}
            color="#005036"
            icon={<Scale className="w-5 h-5 text-primary" aria-hidden="true" />}
          />

          <InteractiveSvgChart
            title="3. % Grasa corporal"
            subtitle={analytics.periodSubtitle}
            headlineValue={
              analytics.latestBodyFat !== null
                ? `${analytics.latestBodyFat} %`
                : "Sin registros"
            }
            goalLabel={
              analytics.bodyFatDelta !== null
                ? `Variación: ${analytics.bodyFatDelta > 0 ? "+" : ""}${analytics.bodyFatDelta}%`
                : "Composición corporal"
            }
            unit="%"
            type="line"
            data={analytics.bodyFatSeries}
            color="#914847"
            icon={
              <Activity className="w-5 h-5 text-tertiary" aria-hidden="true" />
            }
          />

          <InteractiveSvgChart
            title="4. Proteínas vs. objetivo"
            subtitle={analytics.periodSubtitle}
            headlineValue={`${analytics.avgProtein} g/día`}
            goalLabel={`Meta: ${goals.proteinGrams} g`}
            unit="g"
            type="bar"
            data={analytics.proteinSeries}
            color="#0F766E"
            goalValue={goals.proteinGrams}
            icon={
              <Beef
                className="w-5 h-5 text-macro-protein"
                aria-hidden="true"
              />
            }
          />

          <InteractiveSvgChart
            title="5. Carbohidratos vs. objetivo"
            subtitle={analytics.periodSubtitle}
            headlineValue={`${analytics.avgCarbs} g/día`}
            goalLabel={`Meta: ${goals.carbsGrams} g`}
            unit="g"
            type="bar"
            data={analytics.carbsSeries}
            color="#B45309"
            goalValue={goals.carbsGrams}
            icon={
              <Wheat
                className="w-5 h-5 text-macro-carbs"
                aria-hidden="true"
              />
            }
          />

          <InteractiveSvgChart
            title="6. Grasas vs. objetivo"
            subtitle={analytics.periodSubtitle}
            headlineValue={`${analytics.avgFat} g/día`}
            goalLabel={`Meta: ${goals.fatGrams} g`}
            unit="g"
            type="bar"
            data={analytics.fatSeries}
            color="#914847"
            goalValue={goals.fatGrams}
            icon={
              <Droplet
                className="w-5 h-5 text-macro-fat"
                aria-hidden="true"
              />
            }
          />
        </div>

        {/* Coach Nutricional Semanal IA (oculto temporalmente; cambiar SHOW_WEEKLY_COACH a true para reactivar) */}
        {SHOW_WEEKLY_COACH && <WeeklyCoachCard analytics={analytics} />}
      </div>
    </AppShell>
  );
}
