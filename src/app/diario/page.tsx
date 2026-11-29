"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Share2,
  Sparkles,
  Droplets,
  Flame,
  Camera,
  ImagePlus,
  Trash2,
  Maximize2,
  SlidersHorizontal,
  Copy,
  Download,
  Upload,
  BookmarkPlus,
  Send,
  Loader2,
  ArrowRight,
  Database,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import GoalsEditorModal from "@/components/diario/GoalsEditorModal";
import BarcodeScannerModal from "@/components/diario/BarcodeScannerModal";
import StoriesShareModal from "@/components/diario/StoriesShareModal";
import PhotoZoomModal from "@/components/diario/PhotoZoomModal";
import FoodDatabaseSection from "@/components/diario/FoodDatabaseSection";
import { formatDateKey, useNutritionStore } from "@/lib/store";
import { calculateMacrosForGrams, sumMealEntries } from "@/lib/metabolic";
import type {
  AiAnalysisResult,
  FoodItem,
  MealEntry,
  MealType,
} from "@/types/nutrition";

const MEAL_GROUPS: Array<{ type: MealType; label: string }> = [
  { type: "breakfast", label: "Desayuno" },
  { type: "lunch", label: "Almuerzo" },
  { type: "dinner", label: "Cena" },
  { type: "snack", label: "Tentempié / Otros" },
];

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

function formatReadableDate(dateKey: string): string {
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

export default function DiarioPage() {
  const {
    selectedDate,
    setSelectedDate,
    profile,
    goals,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    customFoods,
    favoriteFoodIds,
    streak,
    canUseAi,
    updateProfile,
    updateGoals,
    incrementAiUsage,
    getDailyLog,
    addMealEntry,
    deleteMealEntry,
    setDailyWeight,
    addWater,
    resetWater,
    addProgressPhoto,
    deleteProgressPhoto,
    saveRecipe,
    deleteRecipe,
    logRecipeToDay,
    toggleFavoriteFood,
    loadSampleData,
    exportBackupJson,
    importBackupJson,
  } = useNutritionStore();

  const [selectedMealType, setSelectedMealType] = useState<MealType>("lunch");
  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{
    url: string;
    title: string;
  } | null>(null);

  const [weightInput, setWeightInput] = useState<string>("");
  const [bodyFatInput, setBodyFatInput] = useState<string>("");

  const [nlText, setNlText] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const todayKey = formatDateKey(new Date());
  const dayLog = getDailyLog(selectedDate);
  const totals = useMemo(() => sumMealEntries(dayLog.meals), [dayLog.meals]);

  const dayPhoto = useMemo(
    () => progressPhotos.find((p) => p.date === selectedDate) ?? null,
    [progressPhotos, selectedDate]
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

  // Anillo calórico
  const kcalPct = Math.min(
    1,
    totals.calories / Math.max(1, goals.calories)
  );
  const ringCircumference = 283;
  const ringOffset = Math.round(ringCircumference * (1 - kcalPct));
  const kcalDiff = goals.calories - totals.calories;

  // Hidratación
  const waterTarget = goals.waterMl || 2500;
  const waterPct = Math.min(
    100,
    Math.round((dayLog.water.consumedMl / Math.max(1, waterTarget)) * 100)
  );

  // Añadir alimento desde base de datos o escáner
  const handleAddFood = (
    food: FoodItem,
    grams: number,
    mealType: MealType = selectedMealType
  ) => {
    const macros = calculateMacrosForGrams(food, grams);
    addMealEntry(
      {
        date: selectedDate,
        mealType,
        foodId: food.id,
        name: food.brand ? `${food.name} (${food.brand})` : food.name,
        grams,
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
        fiber: macros.fiber,
        source: food.barcode ? "barcode" : "search",
      },
      selectedDate
    );
    showToast(`Añadido: ${food.name} (${grams}g)`);
  };

  // Copiar día anterior
  const handleCopyPreviousDay = () => {
    const prevKey = shiftDateKey(selectedDate, -1);
    const prevLog = dailyLogs[prevKey];
    if (!prevLog || prevLog.meals.length === 0) {
      showToast("No hay comidas registradas en el día anterior.");
      return;
    }
    for (const meal of prevLog.meals) {
      addMealEntry(
        {
          date: selectedDate,
          mealType: meal.mealType,
          foodId: meal.foodId,
          name: meal.name,
          grams: meal.grams,
          calories: meal.calories,
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
          fiber: meal.fiber,
          imageUrl: meal.imageUrl,
          notes: meal.notes,
          source: meal.source,
        },
        selectedDate
      );
    }
    showToast(`Copiadas ${prevLog.meals.length} comidas del día anterior.`);
  };

  // Guardar peso diario
  const handleCommitWeight = () => {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isNaN(parsed) && parsed >= 30 && parsed <= 250) {
      setDailyWeight(Math.round(parsed * 10) / 10, selectedDate);
      setWeightInput("");
      showToast(`Peso guardado: ${Math.round(parsed * 10) / 10} kg`);
    }
  };

  // Subir foto corporal con compresión Canvas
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

  // Barra rápida IA en lenguaje natural
  const handleNaturalLanguageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = nlText.trim();
    if (text.length < 3) return;
    if (!canUseAi) {
      showToast(
        "Has alcanzado el límite de 5 análisis gratuitos este mes. Activa PRO en Cuenta."
      );
      return;
    }

    setNlLoading(true);
    try {
      const res = await fetch("/api/ai/analyze-dish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "natural_language",
          text,
          mealType: selectedMealType,
        }),
      });
      const data = (await res.json()) as {
        result?: AiAnalysisResult;
        analysis?: AiAnalysisResult;
        error?: string;
      };
      const analysis = data.result ?? data.analysis;
      if (!res.ok || !analysis) {
        showToast(data.error || "No pudimos analizar esa comida ahora.");
        return;
      }

      if (Array.isArray(analysis.items) && analysis.items.length > 0) {
        for (const item of analysis.items) {
          addMealEntry(
            {
              date: selectedDate,
              mealType: selectedMealType,
              name: item.name,
              grams: Math.round(item.estimatedGrams || 100),
              calories: Math.round(item.calories || 0),
              protein: Math.round((item.protein || 0) * 10) / 10,
              carbs: Math.round((item.carbs || 0) * 10) / 10,
              fat: Math.round((item.fat || 0) * 10) / 10,
              fiber: item.fiber,
              source: "ai",
            },
            selectedDate
          );
        }
        showToast(
          `IA añadió ${analysis.items.length} ${analysis.items.length === 1 ? "alimento" : "alimentos"} al diario.`
        );
      } else {
        addMealEntry(
          {
            date: selectedDate,
            mealType: selectedMealType,
            name: analysis.dishName || text,
            grams: 250,
            calories: Math.round(analysis.totalCalories || 0),
            protein: Math.round((analysis.totalProtein || 0) * 10) / 10,
            carbs: Math.round((analysis.totalCarbs || 0) * 10) / 10,
            fat: Math.round((analysis.totalFat || 0) * 10) / 10,
            source: "ai",
          },
          selectedDate
        );
        showToast(`IA añadió "${analysis.dishName}" al diario.`);
      }

      incrementAiUsage();
      setNlText("");
    } catch {
      showToast("Error de conexión al analizar con IA.");
    } finally {
      setNlLoading(false);
    }
  };

  // Guardar toma actual como receta reutilizable
  const handleSaveMealGroupAsRecipe = (
    mealType: MealType,
    groupLabel: string,
    entries: MealEntry[]
  ) => {
    if (entries.length === 0) return;
    const groupTotals = sumMealEntries(entries);
    saveRecipe({
      name: `${groupLabel} frecuente (${entries[0].name.slice(0, 26)})`,
      mealType,
      servings: 1,
      ingredients: entries.map((e) => ({
        foodId: e.foodId,
        name: e.name,
        grams: e.grams,
        calories: e.calories,
        protein: e.protein,
        carbs: e.carbs,
        fat: e.fat,
      })),
      totalCalories: groupTotals.calories,
      totalProtein: groupTotals.protein,
      totalCarbs: groupTotals.carbs,
      totalFat: groupTotals.fat,
      isFavorite: true,
    });
    showToast("Toma guardada en Mis Recetas.");
  };

  // Exportar / Importar Backup JSON
  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrievolution-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Copia de seguridad JSON descargada.");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    showToast(
      res.ok
        ? "Copia de seguridad restaurada correctamente."
        : res.error || "Archivo no válido."
    );
  };

  const headerActions = (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {/* Navegador de fecha */}
      <div className="flex items-center rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-0.5">
        <button
          type="button"
          onClick={() => {
            setWeightInput("");
            setBodyFatInput("");
            setSelectedDate(shiftDateKey(selectedDate, -1));
          }}
          aria-label="Día anterior"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <label className="relative flex min-h-[40px] cursor-pointer items-center gap-1.5 px-2 text-[13px] font-semibold text-[var(--on-surface)]">
          <Calendar className="hidden h-3.5 w-3.5 text-[var(--primary)] sm:inline" />
          <span className="whitespace-nowrap">
            {selectedDate === todayKey ? "Hoy" : formatReadableDate(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                setWeightInput("");
                setBodyFatInput("");
                setSelectedDate(e.target.value);
              }
            }}
            aria-label="Seleccionar fecha"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <button
          type="button"
          onClick={() => {
            setWeightInput("");
            setBodyFatInput("");
            setSelectedDate(shiftDateKey(selectedDate, 1));
          }}
          aria-label="Día siguiente"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {selectedDate !== todayKey && (
        <button
          type="button"
          onClick={() => {
            setWeightInput("");
            setBodyFatInput("");
            setSelectedDate(todayKey);
          }}
          className="hidden min-h-[40px] rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[12px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] sm:inline-flex sm:items-center"
        >
          Hoy
        </button>
      )}

      <button
        type="button"
        onClick={() => setStoriesOpen(true)}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-2 text-[12px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)] sm:px-3.5 sm:text-[13px]"
      >
        <Share2 className="h-4 w-4" />
        <span className="hidden sm:inline">Stories 9:16</span>
      </button>
    </div>
  );

  return (
    <AppShell activeTab="diario" headerActions={headerActions}>
      {/* Toast flotante */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 max-w-sm rounded-2xl bg-[var(--inverse-surface)] px-4 py-3 text-[13px] font-semibold text-[var(--inverse-on-surface)] shadow-botanical-elevated lg:bottom-6"
        >
          {toast}
        </div>
      )}

      {/* Barra de utilidades rápidas */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[var(--on-surface-variant)]">
          {formatReadableDate(selectedDate)} ·{" "}
          <span className="font-mono tabular-nums">
            {dayLog.meals.length}{" "}
            {dayLog.meals.length === 1 ? "registro" : "registros"}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadSampleData();
              showToast("Día de ejemplo cargado con comidas y recetas.");
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[12px] font-semibold text-[var(--on-surface-variant)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <Database className="h-3.5 w-3.5" />
            Cargar día de ejemplo
          </button>

          <button
            type="button"
            onClick={handleCopyPreviousDay}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[12px] font-semibold text-[var(--on-surface-variant)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar día anterior
          </button>
        </div>
      </div>

      {/* Grid de 12 columnas fiel a Stitch (Izquierda 5 cols / Derecha 7 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* COLUMNA IZQUIERDA (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          {/* 1. Hero Resumen del día */}
          <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[19px] font-bold text-[var(--on-surface)]">
                Resumen de hoy
              </h2>
              <button
                type="button"
                onClick={() => setGoalsModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 text-[12px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Ajustar metas
              </button>
            </div>

            {/* Anillo calórico SVG + cifra principal */}
            <div className="mt-5 flex items-center gap-5">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 100 100"
                  className="h-28 w-28 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="var(--surface-container-high)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke={
                      kcalDiff < 0 ? "var(--tertiary)" : "var(--primary)"
                    }
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="font-display text-[22px] font-bold leading-none text-[var(--on-surface)] tabular-nums">
                    {totals.calories}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[var(--outline)]">
                    kcal
                  </p>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                  Objetivo diario
                </p>
                <p className="font-mono text-[16px] font-bold text-[var(--on-surface)] tabular-nums">
                  {goals.calories} kcal
                </p>
                <p
                  className={`inline-flex rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold tabular-nums ${
                    kcalDiff < 0
                      ? "bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]"
                      : "bg-[var(--primary-soft)] text-[var(--on-primary-soft)]"
                  }`}
                >
                  {kcalDiff >= 0
                    ? `Restan ${kcalDiff} kcal`
                    : `Exceso +${Math.abs(kcalDiff)} kcal`}
                </p>
              </div>
            </div>

            {/* 3 Barras de macros (Proteínas #0F766E, Carbos #B45309, Grasas TERRACOTA #914847) */}
            <div className="mt-6 space-y-3.5">
              {[
                {
                  label: "Proteínas",
                  current: totals.protein,
                  target: goals.proteinGrams,
                  color: "var(--macro-protein)",
                },
                {
                  label: "Carbohidratos",
                  current: totals.carbs,
                  target: goals.carbsGrams,
                  color: "var(--macro-carbs)",
                },
                {
                  label: "Grasas",
                  current: totals.fat,
                  target: goals.fatGrams,
                  color: "var(--macro-fat)",
                },
              ].map((m) => {
                const pct = Math.min(
                  100,
                  Math.round((m.current / Math.max(1, m.target)) * 100)
                );
                return (
                  <div key={m.label}>
                    <div className="mb-1 flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-[var(--on-surface)]">
                        {m.label}
                      </span>
                      <span className="font-mono text-[12px] font-medium text-[var(--on-surface-variant)] tabular-nums">
                        {m.current}g / {m.target}g ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-container)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Tarjeta Hidratación y Racha */}
          <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="h-5 w-5 text-[var(--macro-protein)]" />
                <h2 className="font-display text-[17px] font-bold text-[var(--on-surface)]">
                  Hidratación y racha
                </h2>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-container)] px-3 py-1 text-[12px] font-bold text-[var(--on-accent-container)] tabular-nums">
                <Flame className="h-3.5 w-3.5" />
                <span>
                  {streak.currentStreak}{" "}
                  {streak.currentStreak === 1 ? "día" : "días"}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <p className="font-mono text-[22px] font-bold text-[var(--on-surface)] tabular-nums">
                {(dayLog.water.consumedMl / 1000).toFixed(2)} L
              </p>
              <p className="font-mono text-[12px] text-[var(--on-surface-variant)] tabular-nums">
                Meta: {(waterTarget / 1000).toFixed(2)} L ({waterPct}%)
              </p>
            </div>

            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface-container)]">
              <div
                className="h-full rounded-full bg-[var(--macro-protein)] transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => addWater(250, selectedDate)}
                className="min-h-[42px] rounded-xl bg-[var(--primary-soft)] px-2 text-[12px] font-semibold text-[var(--on-primary-soft)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)]"
              >
                +250 ml
              </button>
              <button
                type="button"
                onClick={() => addWater(500, selectedDate)}
                className="min-h-[42px] rounded-xl bg-[var(--primary)] px-2 text-[12px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)]"
              >
                +500 ml
              </button>
              <button
                type="button"
                onClick={() => addWater(-250, selectedDate)}
                className="min-h-[42px] rounded-xl border border-[var(--outline-variant)] px-2 text-[12px] font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
              >
                -250 ml
              </button>
              <button
                type="button"
                onClick={() => resetWater(selectedDate)}
                className="min-h-[42px] rounded-xl border border-[var(--outline-variant)] px-2 text-[12px] font-semibold text-[var(--outline)] hover:text-[var(--error)]"
              >
                0 ml
              </button>
            </div>

            <p className="mt-3 text-[11px] text-[var(--on-surface-variant)] tabular-nums">
              Mejor racha histórica: {streak.longestStreak}{" "}
              {streak.longestStreak === 1 ? "día" : "días"} · Días totales
              registrados: {streak.totalDaysLogged}
            </p>
          </section>

          {/* 3. Tarjeta Registro Corporal */}
          <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <h2 className="font-display text-[17px] font-bold text-[var(--on-surface)]">
              Registro corporal
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--on-surface-variant)]">
              Anota tu peso, % de grasa y guarda tu foto de progreso en local.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                  Peso (kg)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={displayedWeight}
                    onChange={(e) => setWeightInput(e.target.value)}
                    onBlur={handleCommitWeight}
                    placeholder={String(profile.weightKg)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                  % Grasa corporal
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={displayedBodyFat}
                  onChange={(e) => setBodyFatInput(e.target.value)}
                  placeholder="Ej: 16,5"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
            </div>

            {/* Inputs ocultos de cámara y galería */}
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

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
              >
                <Camera className="h-4 w-4 text-[var(--primary)]" />
                Hacer foto
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
              >
                <ImagePlus className="h-4 w-4 text-[var(--primary)]" />
                Galería
              </button>
            </div>

            {/* Vista previa de foto corporal del día */}
            {dayPhoto && dayPhoto.imageDataUrl.trim() ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setZoomPhoto({
                      url: dayPhoto.imageDataUrl,
                      title: `Foto corporal · ${formatReadableDate(selectedDate)}`,
                    })
                  }
                  className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl"
                >
                  <img
                    src={dayPhoto.imageDataUrl}
                    alt="Foto corporal del día"
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  <span className="absolute bottom-1 right-1 rounded-md bg-black/55 p-1 text-white">
                    <Maximize2 className="h-3 w-3" />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[var(--on-surface)]">
                    Foto de progreso guardada
                  </p>
                  <p className="text-[11px] text-[var(--on-surface-variant)]">
                    Solo visible en tu dispositivo
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      deleteProgressPhoto(dayPhoto.id);
                      showToast("Foto corporal eliminada.");
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--error)] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar foto
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-[var(--outline)]">
                Aún no hay foto corporal para esta fecha.
              </p>
            )}
          </section>

          {/* 4. Diario de comidas agrupado por toma */}
          <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <h2 className="font-display text-[19px] font-bold text-[var(--on-surface)]">
              Diario de comidas
            </h2>

            {dayLog.meals.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-6 text-center">
                <p className="text-[14px] font-semibold text-[var(--on-surface)]">
                  Tu diario de hoy está vacío
                </p>
                <p className="mt-1 text-[12px] text-[var(--on-surface-variant)]">
                  Añade alimentos desde la base española, escribe con IA en
                  lenguaje natural o carga un día de ejemplo.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {MEAL_GROUPS.map((group) => {
                  const entries = dayLog.meals.filter(
                    (m) => m.mealType === group.type
                  );
                  if (entries.length === 0) return null;
                  const sub = sumMealEntries(entries);
                  return (
                    <div
                      key={group.type}
                      className="rounded-2xl border border-[var(--outline-variant)]/80 bg-[var(--surface-container-low)]/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--outline-variant)]/70 pb-2">
                        <div>
                          <h3 className="font-display text-[15px] font-bold text-[var(--on-surface)]">
                            {group.label}
                          </h3>
                          <p className="font-mono text-[11px] text-[var(--on-surface-variant)] tabular-nums">
                            {sub.calories} kcal · P {sub.protein}g · C{" "}
                            {sub.carbs}g · G {sub.fat}g
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleSaveMealGroupAsRecipe(
                              group.type,
                              group.label,
                              entries
                            )
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[12px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Guardar receta
                        </button>
                      </div>

                      <ul className="mt-2.5 space-y-2">
                        {entries.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-2.5 rounded-xl bg-[var(--surface-container-lowest)] p-2.5"
                          >
                            {entry.imageUrl && entry.imageUrl.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  setZoomPhoto({
                                    url: entry.imageUrl!,
                                    title: entry.name,
                                  })
                                }
                                className="h-11 w-11 shrink-0 overflow-hidden rounded-lg"
                              >
                                <img
                                  src={entry.imageUrl}
                                  alt={entry.name}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-semibold text-[var(--on-surface)]">
                                {entry.name}
                              </p>
                              <p className="font-mono text-[11px] text-[var(--on-surface-variant)] tabular-nums">
                                {entry.grams}g · {entry.calories} kcal · P{" "}
                                {entry.protein}g · C {entry.carbs}g · G{" "}
                                {entry.fat}g
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                deleteMealEntry(selectedDate, entry.id)
                              }
                              aria-label={`Eliminar ${entry.name}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--outline)] hover:bg-[var(--error-container)] hover:text-[var(--error)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* COLUMNA DERECHA (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* 1. Barra rápida IA en lenguaje natural + Banner directo a /ia-premium */}
          <section className="rounded-[20px] border border-[var(--secondary-container)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <img
                  src="/images/dish-salmon-bowl.png"
                  alt="Plato saludable analizado con IA"
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                />
                <div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[var(--primary)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Registro rápido con IA
                  </div>
                  <h2 className="font-display text-[18px] font-bold text-[var(--on-surface)]">
                    Escribe lo que has comido o analiza una foto
                  </h2>
                </div>
              </div>

              <Link
                href="/ia-premium"
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-soft)] px-3.5 text-[13px] font-semibold text-[var(--on-primary-soft)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)]"
              >
                <span>Analizador foto</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <form
              onSubmit={(e) => void handleNaturalLanguageSubmit(e)}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={nlText}
                onChange={(e) => setNlText(e.target.value)}
                placeholder="Ej: 2 tostadas con tomate, aceite y 1 café con leche"
                className="min-h-[46px] flex-1 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)]/50 px-3.5 text-[14px] text-[var(--on-surface)] placeholder:text-[var(--outline)] focus:border-[var(--primary)] focus:bg-[var(--surface-container-lowest)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={nlLoading || nlText.trim().length < 3}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-[14px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)] disabled:opacity-55"
              >
                {nlLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Añadir con IA</span>
              </button>
            </form>
          </section>

          {/* 2. Base de Alimentos + Open Food Facts + Escáner + Mis Recetas */}
          <FoodDatabaseSection
            dailyLogs={dailyLogs}
            customFoods={customFoods}
            favoriteFoodIds={favoriteFoodIds}
            savedRecipes={savedRecipes}
            selectedMealType={selectedMealType}
            onChangeMealType={setSelectedMealType}
            onAddFood={handleAddFood}
            onToggleFavorite={toggleFavoriteFood}
            onOpenScanner={() => setScannerOpen(true)}
            onLogRecipe={(recipeId, mealType) => {
              logRecipeToDay(recipeId, mealType, selectedDate);
              showToast("Receta añadida al diario.");
            }}
            onDeleteRecipe={(recipeId) => {
              deleteRecipe(recipeId);
              showToast("Receta eliminada.");
            }}
          />

          {/* 3. Panel Copia de seguridad y restauración JSON */}
          <section className="rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-[17px] font-bold text-[var(--on-surface)]">
                  Copia de seguridad y restauración
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--on-surface-variant)]">
                  Exporta o restaura tu diario completo, recetas, metas y fotos
                  en formato JSON.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3.5 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
                >
                  <Download className="h-4 w-4 text-[var(--primary)]" />
                  Exportar JSON
                </button>

                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportBackup(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3.5 text-[13px] font-semibold text-[var(--on-surface)] hover:border-[var(--primary)]"
                >
                  <Upload className="h-4 w-4 text-[var(--primary)]" />
                  Restaurar JSON
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modales */}
      <GoalsEditorModal
        open={goalsModalOpen}
        onClose={() => setGoalsModalOpen(false)}
        profile={profile}
        goals={goals}
        onSaveProfileAndGoals={(patch, recalculate, manual) => {
          updateProfile(patch, recalculate);
          if (!recalculate && manual) {
            updateGoals(manual);
          }
          showToast("Metas nutricionales actualizadas.");
        }}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSelectFood={(food, grams) =>
          handleAddFood(food, grams, selectedMealType)
        }
      />

      <StoriesShareModal
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
        dateLabel={formatReadableDate(selectedDate)}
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
