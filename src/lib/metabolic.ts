import type {
  ActivityLevel,
  FoodItem,
  GoalType,
  MacroTotals,
  MealEntry,
  MetabolicGoals,
  Sex,
  UserProfile,
} from "@/types/nutrition";

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { label: string; description: string }
> = {
  sedentary: {
    label: "Sedentario",
    description: "Trabajo de oficina y poco ejercicio diario",
  },
  light: {
    label: "Actividad ligera",
    description: "Caminatas frecuentes o entrenamiento 1–3 días/semana",
  },
  moderate: {
    label: "Actividad moderada",
    description: "Entrenamiento estructurado 3–5 días/semana",
  },
  active: {
    label: "Muy activo",
    description: "Entrenamiento intenso 6–7 días/semana o trabajo físico",
  },
  very_active: {
    label: "Atleta / Doble sesión",
    description: "Actividad física muy exigente todos los días",
  },
};

export const GOAL_LABELS: Record<
  GoalType,
  { label: string; description: string; deltaPercent: number }
> = {
  cut: {
    label: "Definir",
    description: "Déficit calórico sostenible priorizando proteína",
    deltaPercent: -0.15,
  },
  maintain: {
    label: "Mantener",
    description: "Equilibrio energético para conservar peso y rendimiento",
    deltaPercent: 0,
  },
  bulk: {
    label: "Volumen",
    description: "Superávit controlado para ganar masa muscular",
    deltaPercent: 0.12,
  },
};

/**
 * Ecuación Mifflin-St Jeor para Tasa Metabólica Basal (TMB / BMR).
 */
export function calculateBmr(params: {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
}): number {
  const safeWeight = Math.max(30, Math.min(250, params.weightKg));
  const safeHeight = Math.max(120, Math.min(230, params.heightCm));
  const safeAge = Math.max(14, Math.min(100, params.age));

  const base = 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge;
  if (params.sex === "male") return Math.round(base + 5);
  if (params.sex === "female") return Math.round(base - 161);
  return Math.round(base - 78);
}

/**
 * Hidratación diaria recomendada en mililitros según peso y nivel de actividad.
 */
export function calculateRecommendedWaterMl(
  weightKg: number,
  activityLevel: ActivityLevel
): number {
  const safeWeight = Math.max(35, Math.min(200, weightKg));
  const activityBonus: Record<ActivityLevel, number> = {
    sedentary: 0,
    light: 250,
    moderate: 450,
    active: 650,
    very_active: 850,
  };
  const raw = safeWeight * 35 + activityBonus[activityLevel];
  const rounded = Math.round(raw / 50) * 50;
  return Math.max(1500, Math.min(5000, rounded));
}

/**
 * Calcula metas completas de calorías, macros, fibra e hidratación
 * a partir del perfil del usuario con Mifflin-St Jeor.
 */
export function calculateMetabolicGoals(
  profile: Pick<
    UserProfile,
    "sex" | "age" | "heightCm" | "weightKg" | "activityLevel" | "goal"
  >
): MetabolicGoals {
  const bmr = calculateBmr({
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
  });

  const multiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel] ?? 1.55;
  const tdee = Math.round(bmr * multiplier);

  const deltaPercent = GOAL_LABELS[profile.goal]?.deltaPercent ?? 0;
  const minSafeCalories = profile.sex === "female" ? 1200 : 1450;
  const targetCalories = Math.max(
    minSafeCalories,
    Math.round((tdee * (1 + deltaPercent)) / 10) * 10
  );

  // Proteína coherente con evidencia deportiva: 2.0 g/kg en definición, 1.8 mantenimiento, 1.9 volumen
  const proteinPerKg =
    profile.goal === "cut" ? 2.0 : profile.goal === "bulk" ? 1.9 : 1.8;
  const rawProtein = Math.round(profile.weightKg * proteinPerKg);
  const maxProteinFromCals = Math.round((targetCalories * 0.4) / 4);
  const proteinGrams = Math.max(
    60,
    Math.min(rawProtein, maxProteinFromCals, 260)
  );

  // Grasas saludables: ~0.85 g/kg (al menos 22% y como máximo 32% de las calorías)
  const rawFat = Math.round(profile.weightKg * 0.85);
  const minFat = Math.round((targetCalories * 0.22) / 9);
  const maxFat = Math.round((targetCalories * 0.32) / 9);
  const fatGrams = Math.max(minFat, Math.min(rawFat, maxFat));

  // Carbohidratos: el resto de calorías disponibles
  const remainingCalories =
    targetCalories - proteinGrams * 4 - fatGrams * 9;
  const carbsGrams = Math.max(50, Math.round(remainingCalories / 4));

  // Recalcular calorías coherentes con el reparto exacto de gramos
  const coherentCalories =
    proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9;

  // Fibra: ~14 g por cada 1.000 kcal
  const fiberGrams = Math.max(20, Math.round((coherentCalories / 1000) * 14));

  const waterMl = calculateRecommendedWaterMl(
    profile.weightKg,
    profile.activityLevel
  );

  return {
    bmr,
    tdee,
    calories: coherentCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
    waterMl,
    isCustom: false,
  };
}

/**
 * Calcula macros exactos para una cantidad dada en gramos de un FoodItem.
 */
export function calculateMacrosForGrams(
  food: Pick<
    FoodItem,
    | "caloriesPer100g"
    | "proteinPer100g"
    | "carbsPer100g"
    | "fatPer100g"
    | "fiberPer100g"
  >,
  grams: number
): MacroTotals {
  const factor = Math.max(0, grams) / 100;
  return {
    calories: Math.round(food.caloriesPer100g * factor),
    protein: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbs: Math.round(food.carbsPer100g * factor * 10) / 10,
    fat: Math.round(food.fatPer100g * factor * 10) / 10,
    fiber:
      food.fiberPer100g !== undefined
        ? Math.round(food.fiberPer100g * factor * 10) / 10
        : undefined,
  };
}

/**
 * Suma calorías y macronutrientes de un conjunto de registros de comidas.
 */
export function sumMealEntries(entries: MealEntry[]): MacroTotals {
  const totals = entries.reduce(
    (acc, entry) => ({
      calories: acc.calories + (entry.calories || 0),
      protein: acc.protein + (entry.protein || 0),
      carbs: acc.carbs + (entry.carbs || 0),
      fat: acc.fat + (entry.fat || 0),
      fiber: (acc.fiber || 0) + (entry.fiber || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
    fiber: Math.round((totals.fiber || 0) * 10) / 10,
  };
}
