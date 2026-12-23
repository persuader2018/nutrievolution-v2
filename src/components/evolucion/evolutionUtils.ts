import type { DailyLog, ProgressPhoto } from "@/types/nutrition";
import { formatDateKey } from "@/lib/store";

export type EvolutionViewMode = "daily" | "weekly" | "monthly" | "custom";

export interface ChartDataPoint {
  key: string;
  label: string;
  fullLabel: string;
  value: number | null;
  secondaryNote?: string;
}

export interface DaySummaryRecord {
  date: string;
  mealCount: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  weightKg?: number;
  bodyFatPercent?: number;
  photos: ProgressPhoto[];
}

export interface PeriodAnalytics {
  periodTitle: string;
  periodSubtitle: string;
  startDate: string;
  endDate: string;
  daysInRange: DaySummaryRecord[];
  loggedDaysCount: number;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgWeightKg: number | null;
  latestWeightKg: number | null;
  weightDeltaKg: number | null;
  latestBodyFat: number | null;
  bodyFatDelta: number | null;
  caloriesSeries: ChartDataPoint[];
  proteinSeries: ChartDataPoint[];
  carbsSeries: ChartDataPoint[];
  fatSeries: ChartDataPoint[];
  weightSeries: ChartDataPoint[];
  bodyFatSeries: ChartDataPoint[];
}

const WEEKDAY_SHORT_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const WEEKDAY_SHORT_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_SHORT_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];
const MONTH_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function formatSpanishDateShort(
  dateKey: string,
  locale: "es" | "en" = "es"
): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
  }).format(dt);
}

export function formatSpanishDateFull(
  dateKey: string,
  locale: "es" | "en" = "es"
): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

function getMondayOfWeek(ref: Date): Date {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const day = d.getDay(); // 0 dom, 1 lun ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function buildDayRecord(
  dateKey: string,
  dailyLogs: Record<string, DailyLog>,
  photosByDate: Map<string, ProgressPhoto[]>
): DaySummaryRecord {
  const log = dailyLogs[dateKey];
  const photos = photosByDate.get(dateKey) ?? [];

  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;

  if (log) {
    for (const meal of log.meals) {
      calories += meal.calories;
      protein += meal.protein;
      carbs += meal.carbs;
      fat += meal.fat;
    }
  }

  const photoWithWeight = photos.find((p) => typeof p.weightKg === "number");
  const photoWithFat = photos.find((p) => typeof p.bodyFatPercent === "number");

  return {
    date: dateKey,
    mealCount: log?.meals.length ?? 0,
    calories: Math.round(calories),
    protein: round1(protein),
    carbs: round1(carbs),
    fat: round1(fat),
    waterMl: log?.water.consumedMl ?? 0,
    weightKg:
      typeof log?.weightKg === "number"
        ? log.weightKg
        : photoWithWeight?.weightKg,
    bodyFatPercent:
      typeof log?.bodyFatPercent === "number"
        ? log.bodyFatPercent
        : photoWithFat?.bodyFatPercent,
    photos,
  };
}

export function computePeriodAnalytics(params: {
  mode: EvolutionViewMode;
  offset: number;
  customFrom: string;
  customTo: string;
  dailyLogs: Record<string, DailyLog>;
  progressPhotos: ProgressPhoto[];
  locale?: "es" | "en";
}): PeriodAnalytics {
  const {
    mode,
    offset,
    customFrom,
    customTo,
    dailyLogs,
    progressPhotos,
    locale = "es",
  } = params;
  const isEn = locale === "en";
  const WEEKDAY_SHORT = isEn ? WEEKDAY_SHORT_EN : WEEKDAY_SHORT_ES;
  const MONTH_SHORT = isEn ? MONTH_SHORT_EN : MONTH_SHORT_ES;

  const photosByDate = new Map<string, ProgressPhoto[]>();
  for (const photo of progressPhotos) {
    const list = photosByDate.get(photo.date) ?? [];
    list.push(photo);
    photosByDate.set(photo.date, list);
  }

  const now = new Date();
  let startDate: Date;
  let endDate: Date;
  let periodTitle = "";
  let periodSubtitle = "";

  if (mode === "daily") {
    const monday = getMondayOfWeek(now);
    monday.setDate(monday.getDate() + offset * 7);
    startDate = monday;
    endDate = new Date(monday);
    endDate.setDate(monday.getDate() + 6);
    periodTitle =
      offset === 0
        ? isEn
          ? "Current week"
          : "Semana actual"
        : offset === -1
          ? isEn
            ? "Last week"
            : "Semana pasada"
          : isEn
            ? `Week of ${formatSpanishDateShort(formatDateKey(startDate), locale)}`
            : `Semana del ${formatSpanishDateShort(formatDateKey(startDate), locale)}`;
    periodSubtitle = `${formatSpanishDateShort(formatDateKey(startDate), locale)} – ${formatSpanishDateShort(formatDateKey(endDate), locale)}`;
  } else if (mode === "weekly") {
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    startDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
    endDate = new Date(
      targetMonth.getFullYear(),
      targetMonth.getMonth() + 1,
      0
    );
    const monthName = new Intl.DateTimeFormat(isEn ? "en-US" : "es-ES", {
      month: "long",
      year: "numeric",
    }).format(startDate);
    periodTitle = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    periodSubtitle = isEn
      ? "Weekly summary (Wk 1 – Wk 5)"
      : "Resumen por semanas (Sem 1 – Sem 5)";
  } else if (mode === "monthly") {
    const year = now.getFullYear() + offset;
    startDate = new Date(year, 0, 1);
    endDate = new Date(year, 11, 31);
    periodTitle = isEn ? `Year ${year}` : `Año ${year}`;
    periodSubtitle = isEn
      ? "Monthly averages (Jan – Dec)"
      : "Promedios mensuales (Ene – Dic)";
  } else {
    const fromDt = customFrom
      ? parseDateKey(customFrom)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
    const toDt = customTo ? parseDateKey(customTo) : now;
    if (fromDt <= toDt) {
      startDate = fromDt;
      endDate = toDt;
    } else {
      startDate = toDt;
      endDate = fromDt;
    }
    periodTitle = isEn ? "Custom range" : "Periodo personalizado";
    periodSubtitle = `${formatSpanishDateShort(formatDateKey(startDate), locale)} – ${formatSpanishDateShort(formatDateKey(endDate), locale)}`;
  }

  const startKey = formatDateKey(startDate);
  const endKey = formatDateKey(endDate);

  // Construir lista de días del rango (para custom/daily/weekly) o todos los días con registros en el año (para monthly)
  const daysInRange: DaySummaryRecord[] = [];
  if (mode === "monthly") {
    const yearPrefix = `${startDate.getFullYear()}-`;
    const allKeys = new Set<string>([
      ...Object.keys(dailyLogs).filter((k) => k.startsWith(yearPrefix)),
      ...progressPhotos
        .map((p) => p.date)
        .filter((k) => k.startsWith(yearPrefix)),
    ]);
    for (const key of Array.from(allKeys).sort()) {
      daysInRange.push(buildDayRecord(key, dailyLogs, photosByDate));
    }
  } else {
    const cursor = new Date(startDate);
    let safety = 0;
    while (cursor <= endDate && safety < 370) {
      const key = formatDateKey(cursor);
      daysInRange.push(buildDayRecord(key, dailyLogs, photosByDate));
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }
  }

  const loggedDays = daysInRange.filter(
    (d) => d.mealCount > 0 || d.calories > 0
  );
  const loggedDaysCount = loggedDays.length;

  const avgCalories =
    loggedDaysCount > 0
      ? Math.round(
          loggedDays.reduce((s, d) => s + d.calories, 0) / loggedDaysCount
        )
      : 0;
  const avgProtein =
    loggedDaysCount > 0
      ? round1(loggedDays.reduce((s, d) => s + d.protein, 0) / loggedDaysCount)
      : 0;
  const avgCarbs =
    loggedDaysCount > 0
      ? round1(loggedDays.reduce((s, d) => s + d.carbs, 0) / loggedDaysCount)
      : 0;
  const avgFat =
    loggedDaysCount > 0
      ? round1(loggedDays.reduce((s, d) => s + d.fat, 0) / loggedDaysCount)
      : 0;

  const weightDays = daysInRange.filter(
    (d) => typeof d.weightKg === "number" && d.weightKg > 0
  );
  const avgWeightKg =
    weightDays.length > 0
      ? round1(
          weightDays.reduce((s, d) => s + (d.weightKg ?? 0), 0) /
            weightDays.length
        )
      : null;
  const latestWeightKg =
    weightDays.length > 0
      ? (weightDays[weightDays.length - 1].weightKg ?? null)
      : null;
  const weightDeltaKg =
    weightDays.length >= 2
      ? round1(
          (weightDays[weightDays.length - 1].weightKg ?? 0) -
            (weightDays[0].weightKg ?? 0)
        )
      : null;

  const fatDays = daysInRange.filter(
    (d) => typeof d.bodyFatPercent === "number" && d.bodyFatPercent > 0
  );
  const latestBodyFat =
    fatDays.length > 0
      ? (fatDays[fatDays.length - 1].bodyFatPercent ?? null)
      : null;
  const bodyFatDelta =
    fatDays.length >= 2
      ? round1(
          (fatDays[fatDays.length - 1].bodyFatPercent ?? 0) -
            (fatDays[0].bodyFatPercent ?? 0)
        )
      : null;

  // Construcción de las 6 series según granularidad
  const caloriesSeries: ChartDataPoint[] = [];
  const proteinSeries: ChartDataPoint[] = [];
  const carbsSeries: ChartDataPoint[] = [];
  const fatSeries: ChartDataPoint[] = [];
  const weightSeries: ChartDataPoint[] = [];
  const bodyFatSeries: ChartDataPoint[] = [];

  if (mode === "daily") {
    daysInRange.forEach((day, idx) => {
      const shortLabel =
        WEEKDAY_SHORT[idx] ?? formatSpanishDateShort(day.date, locale);
      const fullLabel = formatSpanishDateFull(day.date, locale);
      caloriesSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.calories,
      });
      proteinSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.protein,
      });
      carbsSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.carbs,
      });
      fatSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.fat,
      });
      weightSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.weightKg ?? null,
      });
      bodyFatSeries.push({
        key: day.date,
        label: shortLabel,
        fullLabel,
        value: day.bodyFatPercent ?? null,
      });
    });
  } else if (mode === "weekly") {
    // 5 semanas del mes: Sem 1 (1-7), Sem 2 (8-14), Sem 3 (15-21), Sem 4 (22-28), Sem 5 (29-31)
    for (let w = 0; w < 5; w++) {
      const startDayNum = w * 7 + 1;
      const endDayNum = Math.min((w + 1) * 7, daysInRange.length);
      const slice = daysInRange.slice(startDayNum - 1, endDayNum);
      const activeMeals = slice.filter((d) => d.mealCount > 0 || d.calories > 0);
      const activeWeights = slice.filter((d) => typeof d.weightKg === "number");
      const activeFat = slice.filter((d) => typeof d.bodyFatPercent === "number");

      const label = isEn ? `Wk ${w + 1}` : `Sem ${w + 1}`;
      const fullLabel =
        slice.length > 0
          ? `${label} (${formatSpanishDateShort(slice[0].date, locale)} – ${formatSpanishDateShort(slice[slice.length - 1].date, locale)})`
          : label;

      const avg = (fn: (d: DaySummaryRecord) => number) =>
        activeMeals.length > 0
          ? round1(activeMeals.reduce((s, d) => s + fn(d), 0) / activeMeals.length)
          : 0;

      caloriesSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value: Math.round(avg((d) => d.calories)),
      });
      proteinSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value: avg((d) => d.protein),
      });
      carbsSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value: avg((d) => d.carbs),
      });
      fatSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value: avg((d) => d.fat),
      });
      weightSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value:
          activeWeights.length > 0
            ? round1(
                activeWeights.reduce((s, d) => s + (d.weightKg ?? 0), 0) /
                  activeWeights.length
              )
            : null,
      });
      bodyFatSeries.push({
        key: `w${w + 1}`,
        label,
        fullLabel,
        value:
          activeFat.length > 0
            ? round1(
                activeFat.reduce((s, d) => s + (d.bodyFatPercent ?? 0), 0) /
                  activeFat.length
              )
            : null,
      });
    }
  } else if (mode === "monthly") {
    const year = startDate.getFullYear();
    for (let m = 0; m < 12; m++) {
      const prefix = `${year}-${String(m + 1).padStart(2, "0")}`;
      const slice = daysInRange.filter((d) => d.date.startsWith(prefix));
      const activeMeals = slice.filter((d) => d.mealCount > 0 || d.calories > 0);
      const activeWeights = slice.filter((d) => typeof d.weightKg === "number");
      const activeFat = slice.filter((d) => typeof d.bodyFatPercent === "number");

      const label = MONTH_SHORT[m];
      const fullLabel = `${label} ${year}`;

      const avg = (fn: (d: DaySummaryRecord) => number) =>
        activeMeals.length > 0
          ? round1(activeMeals.reduce((s, d) => s + fn(d), 0) / activeMeals.length)
          : 0;

      caloriesSeries.push({
        key: prefix,
        label,
        fullLabel,
        value: Math.round(avg((d) => d.calories)),
      });
      proteinSeries.push({
        key: prefix,
        label,
        fullLabel,
        value: avg((d) => d.protein),
      });
      carbsSeries.push({
        key: prefix,
        label,
        fullLabel,
        value: avg((d) => d.carbs),
      });
      fatSeries.push({
        key: prefix,
        label,
        fullLabel,
        value: avg((d) => d.fat),
      });
      weightSeries.push({
        key: prefix,
        label,
        fullLabel,
        value:
          activeWeights.length > 0
            ? round1(
                activeWeights.reduce((s, d) => s + (d.weightKg ?? 0), 0) /
                  activeWeights.length
              )
            : null,
      });
      bodyFatSeries.push({
        key: prefix,
        label,
        fullLabel,
        value:
          activeFat.length > 0
            ? round1(
                activeFat.reduce((s, d) => s + (d.bodyFatPercent ?? 0), 0) /
                  activeFat.length
              )
            : null,
      });
    }
  } else {
    // Rango personalizado: limitar a máximo 21 barras/puntos agrupando si hace falta
    const maxPoints = 21;
    const step = Math.max(1, Math.ceil(daysInRange.length / maxPoints));
    for (let i = 0; i < daysInRange.length; i += step) {
      const chunk = daysInRange.slice(i, i + step);
      const activeMeals = chunk.filter((d) => d.mealCount > 0 || d.calories > 0);
      const activeWeights = chunk.filter((d) => typeof d.weightKg === "number");
      const activeFat = chunk.filter((d) => typeof d.bodyFatPercent === "number");

      const first = chunk[0];
      const last = chunk[chunk.length - 1];
      const label = formatSpanishDateShort(first.date, locale);
      const fullLabel =
        chunk.length === 1
          ? formatSpanishDateFull(first.date, locale)
          : `${formatSpanishDateShort(first.date, locale)} – ${formatSpanishDateShort(last.date, locale)}`;

      const avg = (fn: (d: DaySummaryRecord) => number) =>
        activeMeals.length > 0
          ? round1(activeMeals.reduce((s, d) => s + fn(d), 0) / activeMeals.length)
          : 0;

      caloriesSeries.push({
        key: first.date,
        label,
        fullLabel,
        value: Math.round(avg((d) => d.calories)),
      });
      proteinSeries.push({
        key: first.date,
        label,
        fullLabel,
        value: avg((d) => d.protein),
      });
      carbsSeries.push({
        key: first.date,
        label,
        fullLabel,
        value: avg((d) => d.carbs),
      });
      fatSeries.push({
        key: first.date,
        label,
        fullLabel,
        value: avg((d) => d.fat),
      });
      weightSeries.push({
        key: first.date,
        label,
        fullLabel,
        value:
          activeWeights.length > 0
            ? round1(
                activeWeights.reduce((s, d) => s + (d.weightKg ?? 0), 0) /
                  activeWeights.length
              )
            : null,
      });
      bodyFatSeries.push({
        key: first.date,
        label,
        fullLabel,
        value:
          activeFat.length > 0
            ? round1(
                activeFat.reduce((s, d) => s + (d.bodyFatPercent ?? 0), 0) /
                  activeFat.length
              )
            : null,
      });
    }
  }

  return {
    periodTitle,
    periodSubtitle,
    startDate: startKey,
    endDate: endKey,
    daysInRange,
    loggedDaysCount,
    avgCalories,
    avgProtein,
    avgCarbs,
    avgFat,
    avgWeightKg,
    latestWeightKg,
    weightDeltaKg,
    latestBodyFat,
    bodyFatDelta,
    caloriesSeries,
    proteinSeries,
    carbsSeries,
    fatSeries,
    weightSeries,
    bodyFatSeries,
  };
}

export interface ExportCsvResult {
  ok: boolean;
  method: "share" | "download" | "clipboard" | "empty";
  message: string;
}

/**
 * Exporta los registros del periodo de forma multiplataforma:
 * - Móvil / Android: intenta navigator.share con archivo CSV, luego share de resumen, luego portapapeles.
 * - Escritorio: descarga directa del archivo .csv (UTF-8 con BOM).
 */
export async function exportPeriodToCsv(
  days: DaySummaryRecord[],
  filenamePrefix = "nutrievolution-evolucion",
  locale: "es" | "en" = "es"
): Promise<ExportCsvResult> {
  const isEn = locale === "en";
  const activeDays = days.filter(
    (d) =>
      d.mealCount > 0 ||
      d.waterMl > 0 ||
      typeof d.weightKg === "number" ||
      typeof d.bodyFatPercent === "number" ||
      d.photos.length > 0
  );

  if (activeDays.length === 0) {
    return {
      ok: false,
      method: "empty",
      message: isEn
        ? "There are no logs in this period to export."
        : "No hay registros en este periodo para exportar.",
    };
  }

  const header = isEn
    ? [
        "Date",
        "Meals",
        "Calories (kcal)",
        "Protein (g)",
        "Carbs (g)",
        "Fat (g)",
        "Water (ml)",
        "Weight (kg)",
        "Body Fat (%)",
        "Photos",
      ]
    : [
        "Fecha",
        "Comidas",
        "Calorias (kcal)",
        "Proteinas (g)",
        "Carbohidratos (g)",
        "Grasas (g)",
        "Agua (ml)",
        "Peso (kg)",
        "% Grasa corporal",
        "Fotos",
      ];

  const rows = activeDays.map((d) => [
    d.date,
    String(d.mealCount),
    String(d.calories),
    String(d.protein),
    String(d.carbs),
    String(d.fat),
    String(d.waterMl),
    typeof d.weightKg === "number" ? String(d.weightKg) : "",
    typeof d.bodyFatPercent === "number" ? String(d.bodyFatPercent) : "",
    String(d.photos.length),
  ]);

  const csvContent =
    "\uFEFF" +
    [header, ...rows]
      .map((cols) =>
        cols.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

  const filename = `${filenamePrefix}-${formatDateKey(new Date())}.csv`;
  const isMobileLike =
    typeof navigator !== "undefined" &&
    /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "");

  // 1. En móvil/Android: priorizar Web Share API (archivo o texto) y fallback portapapeles
  if (isMobileLike && typeof navigator !== "undefined") {
    try {
      const file = new File([csvContent], filename, {
        type: "text/csv;charset=utf-8;",
      });
      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: isEn ? "Nutrievolution Progress" : "Evolución Nutrievolution",
        });
        return {
          ok: true,
          method: "share",
          message: isEn
            ? "CSV file ready to share or save."
            : "Archivo CSV listo para compartir o guardar.",
        };
      }
    } catch {
      // Continuar con share de texto o portapapeles
    }

    const summaryText = [
      isEn
        ? `Nutrievolution Progress (${activeDays.length} days)`
        : `Evolución Nutrievolution (${activeDays.length} días)`,
      ...activeDays.slice(-14).map((d) => {
        const w = typeof d.weightKg === "number" ? ` · ${d.weightKg} kg` : "";
        return `${d.date}: ${d.calories} kcal (P ${d.protein}g / C ${d.carbs}g / ${isEn ? "F" : "G"} ${d.fat}g)${w}`;
      }),
    ].join("\n");

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: isEn ? "Nutrievolution Progress" : "Evolución Nutrievolution",
          text: summaryText,
        });
        return {
          ok: true,
          method: "share",
          message: isEn
            ? "Progress summary shared."
            : "Resumen de evolución compartido.",
        };
      }
    } catch {
      // Continuar con portapapeles
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(csvContent);
        return {
          ok: true,
          method: "clipboard",
          message: isEn
            ? "CSV data copied to clipboard."
            : "Datos CSV copiados al portapapeles.",
        };
      }
    } catch {
      // Caer a descarga estándar
    }
  }

  // 2. Escritorio (o respaldo final): descarga directa del archivo .csv
  try {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return {
      ok: true,
      method: "download",
      message: isEn
        ? `File downloaded (${filename}).`
        : `Archivo descargado (${filename}).`,
    };
  } catch {
    return {
      ok: false,
      method: "empty",
      message: isEn
        ? "Could not export the file on this device."
        : "No se pudo exportar el archivo en este dispositivo.",
    };
  }
}
