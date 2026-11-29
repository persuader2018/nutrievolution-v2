"use client";

import React, { useEffect, useState } from "react";
import { X, Calculator, SlidersHorizontal, Check } from "lucide-react";
import type {
  ActivityLevel,
  GoalType,
  MetabolicGoals,
  Sex,
  UserProfile,
} from "@/types/nutrition";
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateMetabolicGoals,
} from "@/lib/metabolic";

interface GoalsEditorModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  goals: MetabolicGoals;
  onSaveProfileAndGoals: (
    profilePatch: Partial<UserProfile>,
    recalculate: boolean,
    manualGoals?: Partial<MetabolicGoals>
  ) => void;
}

export default function GoalsEditorModal({
  open,
  onClose,
  profile,
  goals,
  onSaveProfileAndGoals,
}: GoalsEditorModalProps) {
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [age, setAge] = useState<string>(String(profile.age));
  const [heightCm, setHeightCm] = useState<string>(String(profile.heightCm));
  const [weightKg, setWeightKg] = useState<string>(String(profile.weightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile.activityLevel
  );
  const [goal, setGoal] = useState<GoalType>(profile.goal);

  const [manualKcal, setManualKcal] = useState<string>(String(goals.calories));
  const [manualProt, setManualProt] = useState<string>(
    String(goals.proteinGrams)
  );
  const [manualCarbs, setManualCarbs] = useState<string>(
    String(goals.carbsGrams)
  );
  const [manualFat, setManualFat] = useState<string>(String(goals.fatGrams));
  const [manualWater, setManualWater] = useState<string>(String(goals.waterMl));

  useEffect(() => {
    if (!open) return;
    setSex(profile.sex);
    setAge(String(profile.age));
    setHeightCm(String(profile.heightCm));
    setWeightKg(String(profile.weightKg));
    setActivityLevel(profile.activityLevel);
    setGoal(profile.goal);
    setManualKcal(String(goals.calories));
    setManualProt(String(goals.proteinGrams));
    setManualCarbs(String(goals.carbsGrams));
    setManualFat(String(goals.fatGrams));
    setManualWater(String(goals.waterMl));
  }, [open, profile, goals]);

  if (!open) return null;

  const parsedAge = Math.max(14, Math.min(100, Number(age) || profile.age));
  const parsedHeight = Math.max(
    120,
    Math.min(230, Number(heightCm) || profile.heightCm)
  );
  const parsedWeight = Math.max(
    30,
    Math.min(250, Number(weightKg.replace(",", ".")) || profile.weightKg)
  );

  const previewGoals = calculateMetabolicGoals({
    sex,
    age: parsedAge,
    heightCm: parsedHeight,
    weightKg: parsedWeight,
    activityLevel,
    goal,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "auto") {
      onSaveProfileAndGoals(
        {
          sex,
          age: parsedAge,
          heightCm: parsedHeight,
          weightKg: parsedWeight,
          activityLevel,
          goal,
          onboardingCompleted: true,
        },
        true
      );
    } else {
      const p = Math.max(30, Math.round(Number(manualProt) || goals.proteinGrams));
      const c = Math.max(20, Math.round(Number(manualCarbs) || goals.carbsGrams));
      const f = Math.max(20, Math.round(Number(manualFat) || goals.fatGrams));
      const kcal = Math.max(
        1000,
        Math.round(Number(manualKcal) || p * 4 + c * 4 + f * 9)
      );
      const water = Math.max(
        1000,
        Math.min(6000, Math.round(Number(manualWater) || goals.waterMl))
      );
      onSaveProfileAndGoals(
        {
          sex,
          age: parsedAge,
          heightCm: parsedHeight,
          weightKg: parsedWeight,
          activityLevel,
          goal,
        },
        false,
        {
          calories: kcal,
          proteinGrams: p,
          carbsGrams: c,
          fatGrams: f,
          waterMl: water,
          isCustom: true,
        }
      );
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181D1A]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goals-modal-title"
    >
      <div className="animate-fade-up max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-botanical-elevated">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="goals-modal-title"
              className="font-display text-[22px] font-bold text-[var(--on-surface)]"
            >
              Ajustar metas nutricionales
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--on-surface-variant)]">
              Calcula tus calorías con Mifflin-St Jeor o personaliza cada valor.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de metas"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selector de modo */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-container-low)] p-1">
          <button
            type="button"
            onClick={() => setMode("auto")}
            className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition-colors ${
              mode === "auto"
                ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            }`}
          >
            <Calculator className="h-4 w-4" />
            Cálculo Mifflin-St Jeor
          </button>
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition-colors ${
              mode === "manual"
                ? "bg-[var(--surface-container-lowest)] text-[var(--primary)] shadow-botanical"
                : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Edición manual
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "auto" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    Sexo biológico
                  </label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as Sex)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[14px] text-[var(--on-surface)] focus:border-[var(--primary)] focus:outline-none"
                  >
                    <option value="male">Hombre</option>
                    <option value="female">Mujer</option>
                    <option value="other">Prefiero no indicar</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    Edad (años)
                  </label>
                  <input
                    type="number"
                    min={14}
                    max={100}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    Altura (cm)
                  </label>
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                    Peso actual (kg)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                  Nivel de actividad física
                </label>
                <select
                  value={activityLevel}
                  onChange={(e) =>
                    setActivityLevel(e.target.value as ActivityLevel)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 text-[14px] text-[var(--on-surface)] focus:border-[var(--primary)] focus:outline-none"
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {ACTIVITY_LABELS[key].label} —{" "}
                        {ACTIVITY_LABELS[key].description}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                  Objetivo principal
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(GOAL_LABELS) as GoalType[]).map((key) => {
                    const active = goal === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGoal(key)}
                        className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition-colors ${
                          active
                            ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--on-primary-soft)]"
                            : "border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] text-[var(--on-surface)] hover:bg-[var(--surface-container-low)]"
                        }`}
                      >
                        <p className="text-[13px] font-bold">
                          {GOAL_LABELS[key].label}
                        </p>
                        <p className="text-[11px] opacity-80">
                          {key === "cut"
                            ? "-15% kcal"
                            : key === "bulk"
                              ? "+12% kcal"
                              : "Equilibrio"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vista previa calculada */}
              <div className="rounded-2xl border border-[var(--secondary-container)] bg-[var(--primary-soft)]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-semibold text-[var(--on-primary-soft)]">
                  <span>Resultado estimado (TMB {previewGoals.bmr} · TDEE {previewGoals.tdee})</span>
                  <span className="font-mono text-[15px] font-bold tabular-nums">
                    {previewGoals.calories} kcal/día
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-[var(--surface-container-lowest)] p-2">
                    <p className="text-[11px] font-semibold text-[var(--macro-protein)]">
                      Proteína
                    </p>
                    <p className="font-mono text-[14px] font-bold tabular-nums">
                      {previewGoals.proteinGrams}g
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-container-lowest)] p-2">
                    <p className="text-[11px] font-semibold text-[var(--macro-carbs)]">
                      Carbos
                    </p>
                    <p className="font-mono text-[14px] font-bold tabular-nums">
                      {previewGoals.carbsGrams}g
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-container-lowest)] p-2">
                    <p className="text-[11px] font-semibold text-[var(--macro-fat)]">
                      Grasas
                    </p>
                    <p className="font-mono text-[14px] font-bold tabular-nums">
                      {previewGoals.fatGrams}g
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-container-lowest)] p-2">
                    <p className="text-[11px] font-semibold text-[var(--primary)]">
                      Agua
                    </p>
                    <p className="font-mono text-[14px] font-bold tabular-nums">
                      {(previewGoals.waterMl / 1000).toFixed(1)}L
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
                  Calorías diarias objetivo (kcal)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={6000}
                  value={manualKcal}
                  onChange={(e) => setManualKcal(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[15px] font-semibold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--macro-protein)]">
                  Proteínas (g)
                </label>
                <input
                  type="number"
                  min={30}
                  max={350}
                  value={manualProt}
                  onChange={(e) => setManualProt(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--macro-carbs)]">
                  Carbohidratos (g)
                </label>
                <input
                  type="number"
                  min={20}
                  max={700}
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--macro-fat)]">
                  Grasas (g)
                </label>
                <input
                  type="number"
                  min={20}
                  max={250}
                  value={manualFat}
                  onChange={(e) => setManualFat(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[var(--primary)]">
                  Hidratación diaria (ml)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={6000}
                  step={50}
                  value={manualWater}
                  onChange={(e) => setManualWater(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--outline-variant)] px-3 font-mono text-[14px] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[var(--outline-variant)] px-4 py-2 text-[14px] font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2 text-[14px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)]"
            >
              <Check className="h-4 w-4" />
              Guardar metas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
