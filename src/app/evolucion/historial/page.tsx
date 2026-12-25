"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/AppShell";
import DailyHistorySection from "@/components/evolucion/DailyHistorySection";
import type { DaySummaryRecord } from "@/components/evolucion/evolutionUtils";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";
import type { ProgressPhoto } from "@/types/nutrition";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export default function EvolucionHistorialPage() {
  const { locale } = useI18n();
  const { dailyLogs, progressPhotos } = useNutritionStore();

  const allDays: DaySummaryRecord[] = useMemo(() => {
    const photosByDate = new Map<string, ProgressPhoto[]>();
    for (const p of progressPhotos) {
      const list = photosByDate.get(p.date) ?? [];
      list.push(p);
      photosByDate.set(p.date, list);
    }

    const allKeys = Array.from(
      new Set<string>([
        ...Object.keys(dailyLogs),
        ...progressPhotos.map((p) => p.date),
      ])
    ).sort((a, b) => b.localeCompare(a));

    return allKeys.map((date) => {
      const log = dailyLogs[date];
      const photos = photosByDate.get(date) ?? [];
      let calories = 0;
      let protein = 0;
      let carbs = 0;
      let fat = 0;

      if (log) {
        for (const m of log.meals) {
          calories += m.calories;
          protein += m.protein;
          carbs += m.carbs;
          fat += m.fat;
        }
      }

      const photoWithWeight = photos.find((p) => typeof p.weightKg === "number");
      const photoWithFat = photos.find(
        (p) => typeof p.bodyFatPercent === "number"
      );

      return {
        date,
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
        bodyFatPercent: photoWithFat?.bodyFatPercent,
        photos,
      };
    });
  }, [dailyLogs, progressPhotos]);

  return (
    <AppShell activeTab="evolucion">
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/evolucion"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-surface-lowest border border-outline-variant px-4 py-1.5 text-sm font-semibold text-on-surface hover:bg-surface-low transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>
              {locale === "en" ? "Back to Progress" : "Volver a Evolución"}
            </span>
          </Link>
        </div>

        <DailyHistorySection
          days={allDays}
          periodLabel={
            locale === "en" ? "your full history" : "todo tu historial"
          }
        />
      </div>
    </AppShell>
  );
}
