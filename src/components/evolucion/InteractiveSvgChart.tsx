"use client";

import React, { useEffect, useId, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { ChartDataPoint } from "./evolutionUtils";

export interface InteractiveSvgChartProps {
  title: string;
  subtitle?: string;
  headlineValue: string;
  goalLabel?: string;
  unit: string;
  type: "bar" | "line";
  data: ChartDataPoint[];
  color: string;
  overGoalColor?: string;
  goalValue?: number;
  icon?: React.ReactNode;
  emptyMessage?: string;
}

function SvgPlot({
  data,
  type,
  color,
  overGoalColor,
  goalValue,
  unit,
  heightClass,
  expanded,
  locale,
}: {
  data: ChartDataPoint[];
  type: "bar" | "line";
  color: string;
  overGoalColor?: string;
  goalValue?: number;
  unit: string;
  heightClass: string;
  expanded?: boolean;
  locale: "es" | "en";
}) {
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const rawId = useId();
  const safeId = rawId.replace(/:/g, "");
  const areaGradId = `area-${safeId}`;
  const barGradId = `bar-${safeId}`;
  const overBarGradId = `over-${safeId}`;

  const validValues = data
    .map((d) => d.value)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const hasData =
    type === "line"
      ? validValues.length > 0
      : validValues.some((v) => v > 0);

  const width = expanded ? 720 : 420;
  const height = expanded ? 280 : 176;
  const padTop = 22;
  const padBottom = 28;
  const padLeft = expanded ? 46 : 36;
  const padRight = 14;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  let minVal = 0;
  let maxVal = 100;

  if (type === "line" && validValues.length > 0) {
    const rawMin = Math.min(...validValues);
    const rawMax = Math.max(...validValues);
    const span = Math.max(1, rawMax - rawMin);
    minVal = Math.max(0, rawMin - span * 0.2);
    maxVal = rawMax + span * 0.2;
  } else {
    const peak = Math.max(
      1,
      ...validValues,
      typeof goalValue === "number" ? goalValue : 0
    );
    minVal = 0;
    maxVal = peak * 1.15;
  }

  const valueToY = (v: number) => {
    const ratio = (v - minVal) / Math.max(0.0001, maxVal - minVal);
    return padTop + plotH - ratio * plotH;
  };

  const count = Math.max(1, data.length);
  const slotW = plotW / count;
  const barW = Math.max(9, Math.min(expanded ? 38 : 28, slotW * 0.58));

  const linePoints = data
    .map((d, idx) => {
      if (typeof d.value !== "number") return null;
      const x = padLeft + idx * slotW + slotW / 2;
      const y = valueToY(d.value);
      return { idx, x, y, point: d };
    })
    .filter(
      (
        p
      ): p is { idx: number; x: number; y: number; point: ChartDataPoint } =>
        p !== null
    );

  const activePoint =
    hoveredIdx !== null && data[hoveredIdx] ? data[hoveredIdx] : null;

  const yTicks = [0, 0.5, 1].map((t) => {
    const val = minVal + (maxVal - minVal) * t;
    return {
      val: type === "line" ? Math.round(val * 10) / 10 : Math.round(val),
      y: valueToY(val),
    };
  });

  if (!hasData) {
    return (
      <div
        className={`${heightClass} rounded-2xl bg-surface-low/65 border border-dashed border-outline-variant/70 flex items-center justify-center p-4 text-center`}
      >
        <p className="text-xs text-on-surface-variant max-w-xs">
          {type === "line"
            ? tr(
                "Añade registros de peso o % grasa en tu diario para ver la línea de tendencia.",
                "Add weight or body fat % logs to see your trend line."
              )
            : tr(
                "Aún no hay comidas registradas en este periodo.",
                "No meals logged in this period yet."
              )}
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col gap-2">
      {/* Tooltip flotante accesible */}
      <div className="min-h-[26px] flex items-center justify-between text-xs px-1">
        {activePoint ? (
          <div className="inline-flex items-center gap-2 bg-[#002D1E] text-white px-3.5 py-1 rounded-full shadow-md">
            <span className="font-medium text-[#D5EAE0]">
              {activePoint.fullLabel}
            </span>
            <span className="font-mono font-bold tabular-nums text-white">
              {activePoint.value !== null
                ? `${activePoint.value} ${unit}`
                : tr("Sin dato", "No data")}
            </span>
            {typeof goalValue === "number" &&
              goalValue > 0 &&
              activePoint.value !== null && (
                <span className="text-[#FDE68A] font-mono tabular-nums">
                  ({Math.round((activePoint.value / goalValue) * 100)}%)
                </span>
              )}
          </div>
        ) : (
          <span className="text-xs text-outline">
            {tr(
              "Pasa el cursor o toca un punto para ver el detalle",
              "Hover or tap a point to see details"
            )}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`w-full ${heightClass} select-none overflow-visible`}
        role="img"
        aria-label={tr(`Gráfica de valores en ${unit}`, `Chart of values in ${unit}`)}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id={barGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.96" />
            <stop offset="100%" stopColor={color} stopOpacity="0.52" />
          </linearGradient>
          {overGoalColor && (
            <linearGradient id={overBarGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={overGoalColor} stopOpacity="0.96" />
              <stop offset="100%" stopColor={overGoalColor} stopOpacity="0.55" />
            </linearGradient>
          )}
        </defs>

        {/* Líneas guía horizontales */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={tick.y}
              y2={tick.y}
              stroke="#D5DDD7"
              strokeWidth="1"
              strokeDasharray={i === 0 ? undefined : "3 4"}
            />
            <text
              x={padLeft - 6}
              y={tick.y + 3.5}
              textAnchor="end"
              fill="#6F7A72"
              fontSize={expanded ? 11 : 10}
              className="font-mono tabular-nums"
            >
              {tick.val}
            </text>
          </g>
        ))}

        {/* Línea de meta */}
        {typeof goalValue === "number" &&
          goalValue > 0 &&
          goalValue >= minVal &&
          goalValue <= maxVal && (
            <g>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={valueToY(goalValue)}
                y2={valueToY(goalValue)}
                stroke={color}
                strokeOpacity="0.6"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={width - padRight}
                y={valueToY(goalValue) - 5}
                textAnchor="end"
                fill={color}
                fontSize={expanded ? 11 : 9.5}
                fontWeight="600"
              >
                {tr("Meta", "Goal")} {goalValue} {unit}
              </text>
            </g>
          )}

        {/* Barras con relleno degradado suave */}
        {type === "bar" &&
          data.map((d, idx) => {
            const val = d.value ?? 0;
            const xCenter = padLeft + idx * slotW + slotW / 2;
            const x = xCenter - barW / 2;
            const y = valueToY(val);
            const h = Math.max(val > 0 ? 5 : 0, padTop + plotH - y);
            const isHovered = hoveredIdx === idx;
            const isOverGoal =
              Boolean(overGoalColor) &&
              typeof goalValue === "number" &&
              goalValue > 0 &&
              val > goalValue * 1.1;
            const fillUrl = isOverGoal
              ? `url(#${overBarGradId})`
              : `url(#${barGradId})`;

            const showLabel =
              data.length <= 12 || idx % Math.ceil(data.length / 8) === 0;

            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() =>
                  setHoveredIdx((prev) => (prev === idx ? null : idx))
                }
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                {val > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={Math.min(8, barW / 2)}
                    fill={fillUrl}
                    fillOpacity={hoveredIdx === null ? 1 : isHovered ? 1 : 0.45}
                    className="transition-all duration-150"
                  />
                )}
                {showLabel && (
                  <text
                    x={xCenter}
                    y={height - 8}
                    textAnchor="middle"
                    fill={isHovered ? "#181D1A" : "#3F4943"}
                    fontWeight={isHovered ? "700" : "500"}
                    fontSize={expanded ? 11 : 10}
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* Línea y área degradada */}
        {type === "line" && (
          <>
            {linePoints.length >= 2 && (
              <>
                <polygon
                  points={[
                    `${linePoints[0].x},${padTop + plotH}`,
                    ...linePoints.map((p) => `${p.x},${p.y}`),
                    `${linePoints[linePoints.length - 1].x},${padTop + plotH}`,
                  ].join(" ")}
                  fill={`url(#${areaGradId})`}
                />
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth={expanded ? 3.2 : 2.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={linePoints.map((p) => `${p.x},${p.y}`).join(" ")}
                />
              </>
            )}

            {data.map((d, idx) => {
              const xCenter = padLeft + idx * slotW + slotW / 2;
              const showLabel =
                data.length <= 12 || idx % Math.ceil(data.length / 8) === 0;
              const isHovered = hoveredIdx === idx;
              const hasVal = typeof d.value === "number";
              const y = hasVal ? valueToY(d.value as number) : padTop + plotH;

              return (
                <g
                  key={d.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() =>
                    setHoveredIdx((prev) => (prev === idx ? null : idx))
                  }
                  className="cursor-pointer"
                >
                  <rect
                    x={padLeft + idx * slotW}
                    y={padTop}
                    width={slotW}
                    height={plotH + padBottom}
                    fill="transparent"
                  />
                  {hasVal && (
                    <>
                      {isHovered && (
                        <circle
                          cx={xCenter}
                          cy={y}
                          r={9}
                          fill={color}
                          fillOpacity="0.2"
                        />
                      )}
                      <circle
                        cx={xCenter}
                        cy={y}
                        r={isHovered ? 5.5 : 4.2}
                        fill="#FFFFFF"
                        stroke={color}
                        strokeWidth="2.5"
                      />
                    </>
                  )}
                  {showLabel && (
                    <text
                      x={xCenter}
                      y={height - 8}
                      textAnchor="middle"
                      fill={isHovered ? "#181D1A" : "#3F4943"}
                      fontWeight={isHovered ? "700" : "500"}
                      fontSize={expanded ? 11 : 10}
                    >
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        )}
      </svg>
    </div>
  );
}

export default function InteractiveSvgChart({
  title,
  subtitle,
  headlineValue,
  goalLabel,
  unit,
  type,
  data,
  color,
  overGoalColor,
  goalValue,
  icon,
}: InteractiveSvgChartProps) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const numericVals = data
    .map((d) => d.value)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const minStat = numericVals.length ? Math.min(...numericVals) : null;
  const maxStat = numericVals.length ? Math.max(...numericVals) : null;

  return (
    <>
      <section className="card-elevated bg-surface-lowest rounded-3xl p-5 sm:p-6 border border-outline-variant/60 shadow-botanical flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <span className="w-9 h-9 rounded-xl bg-surface-low flex items-center justify-center shrink-0">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-on-surface truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-on-surface-variant">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label={tr(`Ampliar gráfica ${title}`, `Expand chart ${title}`)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-surface-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{tr("Ampliar", "Expand")}</span>
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span
            className="font-display text-2xl sm:text-3xl font-semibold tabular-nums"
            style={{ color }}
          >
            {headlineValue}
          </span>
          {goalLabel && (
            <span className="text-xs font-medium text-on-surface-variant tabular-nums">
              {goalLabel}
            </span>
          )}
        </div>

        <SvgPlot
          data={data}
          type={type}
          color={color}
          overGoalColor={overGoalColor}
          goalValue={goalValue}
          unit={unit}
          heightClass="h-44"
          locale={locale}
        />
      </section>

      {/* Modal Fullscreen */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr(`Vista ampliada de ${title}`, `Expanded view of ${title}`)}
          className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-surface-lowest rounded-3xl border border-outline-variant shadow-botanical-elevated max-w-4xl w-full p-6 sm:p-8 flex flex-col gap-5 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-semibold text-on-surface">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-sm text-on-surface-variant mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={tr("Cerrar vista ampliada", "Close expanded view")}
                className="w-10 h-10 rounded-full bg-surface-low hover:bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-surface-low rounded-2xl p-3.5">
                <span className="text-xs text-on-surface-variant block">
                  {tr("Resumen periodo", "Period summary")}
                </span>
                <span
                  className="font-display text-xl font-semibold tabular-nums"
                  style={{ color }}
                >
                  {headlineValue}
                </span>
              </div>
              <div className="bg-surface-low rounded-2xl p-3.5">
                <span className="text-xs text-on-surface-variant block">
                  {tr("Mínimo", "Minimum")}
                </span>
                <span className="font-mono text-lg font-bold text-on-surface tabular-nums">
                  {minStat !== null ? `${minStat} ${unit}` : "--"}
                </span>
              </div>
              <div className="bg-surface-low rounded-2xl p-3.5">
                <span className="text-xs text-on-surface-variant block">
                  {tr("Máximo", "Maximum")}
                </span>
                <span className="font-mono text-lg font-bold text-on-surface tabular-nums">
                  {maxStat !== null ? `${maxStat} ${unit}` : "--"}
                </span>
              </div>
            </div>

            <SvgPlot
              data={data}
              type={type}
              color={color}
              overGoalColor={overGoalColor}
              goalValue={goalValue}
              unit={unit}
              heightClass="h-72 sm:h-80"
              expanded
              locale={locale}
            />
          </div>
        </div>
      )}
    </>
  );
}
