"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Beef,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplet,
  Flame,
  Scale,
  TrendingUp,
  Wheat,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import InteractiveSvgChart from "@/components/evolucion/InteractiveSvgChart";
import WeeklyCoachCard from "@/components/evolucion/WeeklyCoachCard";
import BeforeAfterComparator from "@/components/evolucion/BeforeAfterComparator";
import DailyHistorySection from "@/components/evolucion/DailyHistorySection";
import {
  computePeriodAnalytics,
  exportPeriodToCsv,
  type EvolutionViewMode,
} from "@/components/evolucion/evolutionUtils";
import { formatDateKey, useNutritionStore } from "@/lib/store";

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

  const headerActions = (
    <button
      type="button"
      onClick={() => exportPeriodToCsv(analytics.daysInRange)}
      className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-lowest border border-outline-variant text-on-surface text-xs font-semibold hover:bg-surface-low transition-colors cursor-pointer"
    >
      <Download className="w-4 h-4 text-primary" aria-hidden="true" />
      <span className="hidden sm:inline">Exportar CSV</span>
    </button>
  );

  return (
    <AppShell activeTab="evolucion" headerActions={headerActions}>
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-6">
        {/* Encabezado */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              Evolución y progreso
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Tendencias de calorías, macros, composición corporal, Coach IA y
              galería comparativa
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-primary-soft text-on-primary-soft text-xs font-semibold font-mono tabular-nums">
            <Flame className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            Racha actual: {streak.currentStreak}{" "}
            {streak.currentStreak === 1 ? "día" : "días"}
          </span>
        </header>

        {/* Barra de filtros: Diaria / Semanal / Mensual + Navegación Ant./Sig. + Desde/Hasta */}
        <section className="bg-surface-lowest rounded-3xl p-4 sm:p-5 border border-outline-variant/60 shadow-botanical flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Tabs de granularidad */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 bg-surface-container rounded-full p-1"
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
                      ? "bg-primary text-on-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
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
                      ? "bg-primary text-on-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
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
                      ? "bg-primary text-on-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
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
                    ? "bg-primary-soft text-on-primary-soft border-primary/30"
                    : "bg-surface-low text-on-surface-variant border-outline-variant hover:text-on-surface"
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Desde / Hasta</span>
              </button>
            </div>

            {/* Navegación Ant. / Sig. */}
            {viewMode !== "custom" && (
              <div className="flex items-center justify-between sm:justify-end gap-2 bg-surface-low rounded-2xl px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setOffset((o) => o - 1)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-surface-lowest border border-outline-variant text-on-surface text-xs font-semibold inline-flex items-center gap-1 hover:bg-surface-container transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Ant.</span>
                </button>
                <div className="text-center px-2">
                  <span className="text-xs font-bold text-on-surface block">
                    {analytics.periodTitle}
                  </span>
                  <span className="text-[11px] text-on-surface-variant">
                    {analytics.periodSubtitle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOffset((o) => o + 1)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-surface-lowest border border-outline-variant text-on-surface text-xs font-semibold inline-flex items-center gap-1 hover:bg-surface-container transition-colors cursor-pointer"
                >
                  <span>Sig.</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Filtro Desde / Hasta */}
          {(showCustomRange || viewMode === "custom") && (
            <div className="pt-3 border-t border-outline-variant/60 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Desde
                </span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => applyCustomRange(e.target.value, customTo)}
                  className="min-h-[42px] rounded-xl bg-surface-low border border-outline-variant px-3 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Hasta
                </span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => applyCustomRange(customFrom, e.target.value)}
                  className="min-h-[42px] rounded-xl bg-surface-low border border-outline-variant px-3 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
              {viewMode === "custom" && (
                <button
                  type="button"
                  onClick={() => selectPresetMode("daily")}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-surface-low border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container cursor-pointer"
                >
                  Volver a semana actual
                </button>
              )}
            </div>
          )}
        </section>

        {/* Resumen global del periodo */}
        <section
          aria-label="Resumen global del periodo"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="bg-surface-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/60 shadow-botanical flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Días registrados
            </span>
            <span className="font-display text-2xl font-bold text-on-surface tabular-nums">
              {analytics.loggedDaysCount}
            </span>
            <span className="text-xs text-on-surface-variant">
              Mejor racha: {streak.longestStreak} d
            </span>
          </div>

          <div className="bg-surface-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/60 shadow-botanical flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Media calorías
            </span>
            <span className="font-display text-2xl font-bold text-primary tabular-nums">
              {analytics.avgCalories} kcal
            </span>
            <span className="text-xs text-on-surface-variant tabular-nums">
              Meta: {goals.calories} kcal/día
            </span>
          </div>

          <div className="bg-surface-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/60 shadow-botanical flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <TrendingUp
                className="w-3.5 h-3.5 text-macro-protein"
                aria-hidden="true"
              />
              Media macros
            </span>
            <span className="font-mono text-sm sm:text-base font-bold text-on-surface tabular-nums mt-0.5">
              <span className="text-macro-protein">{analytics.avgProtein}P</span>{" "}
              · <span className="text-macro-carbs">{analytics.avgCarbs}C</span>{" "}
              · <span className="text-macro-fat">{analytics.avgFat}G</span>
            </span>
            <span className="text-xs text-on-surface-variant tabular-nums">
              Gramos medios diarios
            </span>
          </div>

          <div className="bg-surface-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/60 shadow-botanical flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Peso promedio
            </span>
            <span className="font-display text-2xl font-bold text-on-surface tabular-nums">
              {analytics.avgWeightKg !== null
                ? `${analytics.avgWeightKg} kg`
                : "--"}
            </span>
            <span className="text-xs text-on-surface-variant tabular-nums">
              {analytics.weightDeltaKg !== null
                ? `${analytics.weightDeltaKg > 0 ? "+" : ""}${analytics.weightDeltaKg} kg en periodo`
                : "Sin variación registrada"}
            </span>
          </div>
        </section>

        {/* 6 Gráficas SVG Interactivas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Calorías vs Meta */}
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

          {/* 2. Peso corporal (Línea) */}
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

          {/* 3. % Grasa corporal (Línea en Terracota #914847) */}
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
              <Activity
                className="w-5 h-5 text-tertiary"
                aria-hidden="true"
              />
            }
          />

          {/* 4. Proteínas (#0F766E) */}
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

          {/* 5. Carbohidratos (#B45309) */}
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

          {/* 6. Grasas (TERRACOTA #914847 — CERO violeta) */}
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

        {/* Coach Nutricional Semanal IA */}
        <WeeklyCoachCard analytics={analytics} />

        {/* Comparador Visual Antes / Después */}
        <BeforeAfterComparator />

        {/* Historial día a día + Exportar CSV */}
        <DailyHistorySection
          days={analytics.daysInRange}
          periodLabel={analytics.periodTitle}
        />
      </div>
    </AppShell>
  );
}
