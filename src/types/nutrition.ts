export type Sex = "male" | "female" | "other";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type GoalType = "cut" | "maintain" | "bulk";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type FoodCategory =
  | "frutas"
  | "verduras"
  | "carnes"
  | "pescados"
  | "huevos_lacteos"
  | "legumbres_cereales"
  | "grasas_frutos_secos"
  | "suplementos"
  | "platos_preparados"
  | "bebidas"
  | "otros";

export type SubscriptionTier = "free" | "pro";

export type BillingInterval = "monthly" | "yearly";

export type BillingProvider = "none" | "stripe" | "google_play";

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPercent?: number;
  targetWeightKg?: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface MetabolicGoals {
  bmr: number;
  tdee: number;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  fiberGrams: number;
  waterMl: number;
  isCustom?: boolean;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  nameEn?: string;
  brand?: string;
  barcode?: string;
  imageUrl?: string;
  category: FoodCategory;
  /** Valores nutricionales por cada 100 gramos */
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g?: number;
  /** Ración habitual en gramos */
  defaultServingGrams: number;
  /** Etiqueta legible de la ración (ej. "1 unidad", "1 plato", "1 vaso") */
  servingLabel?: string;
  servingLabelEn?: string;
  isCustom?: boolean;
  source?: "local" | "openfoodfacts" | "ai" | "user" | "custom";
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  foodId?: string;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  imageUrl?: string;
  notes?: string;
  source: "manual" | "search" | "barcode" | "ai" | "recipe";
  createdAt: string;
}

export interface WaterLog {
  date: string; // YYYY-MM-DD
  consumedMl: number;
  targetMl: number;
  entries: Array<{
    id: string;
    amountMl: number;
    timestamp: string;
  }>;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  meals: MealEntry[];
  water: WaterLog;
  weightKg?: number;
  bodyFatPercent?: number;
  notes?: string;
  updatedAt: string;
}

export interface ProgressPhoto {
  id: string;
  date: string; // YYYY-MM-DD
  /** Data URL base64 o URL firmada de Supabase Storage */
  imageDataUrl: string;
  weightKg?: number;
  bodyFatPercent?: number;
  waistCm?: number;
  label?: "frontal" | "lateral" | "espalda" | "otro";
  notes?: string;
  createdAt: string;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalDaysLogged: number;
  activeToday: boolean;
  lastLoggedDate?: string;
}

export interface SavedRecipeIngredient {
  foodId?: string;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface SavedRecipe {
  id: string;
  name: string;
  mealType: MealType;
  servings: number;
  ingredients: SavedRecipeIngredient[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  imageUrl?: string;
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  tier: SubscriptionTier;
  status: "active" | "trialing" | "past_due" | "canceled" | "inactive";
  provider: BillingProvider | "manual";
  interval?: BillingInterval;
  currentPeriodEnd?: string;
  trialUsed?: boolean;
  trialEndsAt?: string;
  cancelAtPeriodEnd?: boolean;
  monthlyAiLimit: number;
  priceMonthlyEur: number;
  priceYearlyEur: number;
  stripeCustomerId?: string;
  testMode?: boolean;
}

export interface AiDetectedItem {
  name: string;
  estimatedGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  confidence?: number;
}

export interface AiAnalysisResult {
  dishName: string;
  summary: string;
  confidence: "alta" | "media" | "baja";
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber?: number;
  items: AiDetectedItem[];
  healthTips?: string[];
  modelUsed?: string;
  analyzedAt: string;
}

export interface AiMonthlyUsage {
  monthKey: string; // YYYY-MM
  count: number;
}

export interface BodyTrainingPriority {
  muscleGroup: string;
  reason: string;
  recommendedExercises: string[];
  weeklyFocus: string;
}

export interface BodyAnalysisResult {
  overallSummary: string;
  physiqueProgress: string;
  musculatureAnalysis: string;
  healthObservations: string;
  trainingPriorities: BodyTrainingPriority[];
  nextSteps: string[];
  disclaimer: string;
  modelUsed: string;
}

export interface LegalConfig {
  brandName: string;
  ownerName: string;
  email: string;
  address: string;
  country: string;
  appUrl: string;
  appVersion: string;
  lastUpdated: string;
  androidPackageName: string;
  privacySummary: {
    localFirst: boolean;
    gdprCompliant: boolean;
    retentionNote: string;
    rightsEmail: string;
  };
}

export interface NutrievolutionBackup {
  version: number;
  exportedAt: string;
  profile: UserProfile;
  goals: MetabolicGoals;
  dailyLogs: Record<string, DailyLog>;
  progressPhotos: ProgressPhoto[];
  savedRecipes: SavedRecipe[];
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  recentFoodIds?: string[];
  savedFoodsCatalog?: Record<string, FoodItem>;
}
