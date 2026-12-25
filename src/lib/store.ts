"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AiMonthlyUsage,
  DailyLog,
  FoodItem,
  MealEntry,
  MealType,
  MetabolicGoals,
  NutrievolutionBackup,
  ProgressPhoto,
  SavedRecipe,
  StreakStats,
  SubscriptionPlan,
  UserProfile,
} from "@/types/nutrition";
import { calculateMetabolicGoals } from "@/lib/metabolic";
import {
  canUseAiAnalysis,
  DEFAULT_FREE_PLAN,
  getRemainingAiAnalyses,
  isNativePlayBillingAvailable,
  restoreNativePlayBillingPurchases,
} from "@/lib/billing";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { SPANISH_FOODS } from "@/data/spanish-foods";
import {
  isNativeHealthConnectAvailable,
  readBodyMetricsFromHealthConnect,
  requestHealthConnectPermissions,
  syncHydrationToHealthConnect,
  syncNutritionToHealthConnect,
  type HealthConnectBodyMetric,
} from "@/lib/healthConnect";
import {
  fetchWithAuth,
  listCloudDailyBackups,
  loadCloudBackup,
  saveCloudBackup,
  setupNativeOAuthListener,
  signInWithGoogle as signInWithGoogleOAuth,
  type CloudDailyBackupItem,
} from "@/lib/cloudSync";

const STORAGE_KEY_META = "nutrievolution_meta_v3";
const STORAGE_KEY_HC = "nutrievo_hc_connected_v1";
const IDB_NAME = "nutrievolution-db";
const IDB_VERSION = 1;
const IDB_STORE_KV = "kv";

export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// IndexedDB ligero para datos pesados (fotos de progreso, logs diarios, recetas)
// ============================================================================

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_KV)) {
          db.createObjectStore(IDB_STORE_KV);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_KV, "readonly");
      const store = tx.objectStore(IDB_STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_KV, "readwrite");
      const store = tx.objectStore(IDB_STORE_KV);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_KV, "readwrite");
      tx.objectStore(IDB_STORE_KV).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// Estado inicial y generador de datos de ejemplo precargables
// ============================================================================

const DEFAULT_PROFILE: UserProfile = {
  id: "local-user",
  name: "Invitado",
  sex: "male",
  age: 30,
  heightCm: 176,
  weightKg: 75,
  targetWeightKg: 72,
  activityLevel: "moderate",
  goal: "maintain",
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

const DEFAULT_GOALS: MetabolicGoals = calculateMetabolicGoals(DEFAULT_PROFILE);

interface PersistedMeta {
  profile: UserProfile;
  goals: MetabolicGoals;
  subscription?: SubscriptionPlan;
  subscriptionOwner?: {
    userId?: string;
    email?: string;
  };
  aiUsage: AiMonthlyUsage;
  favoriteFoodIds: string[];
  recentFoodIds?: string[];
  savedFoodsCatalog?: Record<string, FoodItem>;
}

function clearCachedSubscriptionFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_META);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PersistedMeta>;
    delete parsed.subscription;
    delete parsed.subscriptionOwner;
    window.localStorage.setItem(STORAGE_KEY_META, JSON.stringify(parsed));
  } catch {
    // ignorar
  }
}

function readCachedSubscriptionForUser(
  userId?: string | null,
  email?: string | null
): SubscriptionPlan | null {
  if (typeof window === "undefined") return null;
  if (!userId && !email) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_META);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedMeta>;
    if (!parsed.subscription || !parsed.subscriptionOwner) return null;
    const owner = parsed.subscriptionOwner;
    const matchesId = Boolean(userId && owner.userId && owner.userId === userId);
    const matchesEmail = Boolean(
      email &&
        owner.email &&
        owner.email.toLowerCase() === email.toLowerCase()
    );
    if (matchesId || matchesEmail) {
      return { ...DEFAULT_FREE_PLAN, ...parsed.subscription };
    }
    return null;
  } catch {
    return null;
  }
}

function createEmptyDailyLog(date: string, waterTargetMl: number): DailyLog {
  return {
    date,
    meals: [],
    water: {
      date,
      consumedMl: 0,
      targetMl: waterTargetMl,
      entries: [],
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildSampleDataset(waterTargetMl: number): {
  dailyLogs: Record<string, DailyLog>;
  savedRecipes: SavedRecipe[];
  favoriteFoodIds: string[];
} {
  const now = new Date();
  const todayKey = formatDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday);
  const twoDaysAgo = new Date(now);
  twoDaysAgo.setDate(now.getDate() - 2);
  const twoDaysAgoKey = formatDateKey(twoDaysAgo);

  const isoNow = now.toISOString();

  const todayMeals: MealEntry[] = [
    {
      id: generateId("meal"),
      date: todayKey,
      mealType: "breakfast",
      name: "Tostada integral con tomate triturado, AOVE y 2 huevos poché",
      grams: 230,
      calories: 435,
      protein: 22.4,
      carbs: 38.0,
      fat: 20.5,
      fiber: 6.2,
      source: "manual",
      createdAt: isoNow,
    },
    {
      id: generateId("meal"),
      date: todayKey,
      mealType: "lunch",
      name: "Bol de salmón a la plancha, quinoa, aguacate y edamame",
      grams: 410,
      calories: 645,
      protein: 42.8,
      carbs: 49.5,
      fat: 29.4,
      fiber: 9.4,
      source: "ai",
      createdAt: isoNow,
    },
    {
      id: generateId("meal"),
      date: todayKey,
      mealType: "snack",
      name: "Yogur griego natural con arándanos y 20g de nueces",
      grams: 215,
      calories: 278,
      protein: 15.2,
      carbs: 16.4,
      fat: 16.8,
      fiber: 3.1,
      source: "search",
      createdAt: isoNow,
    },
  ];

  const yesterdayMeals: MealEntry[] = [
    {
      id: generateId("meal"),
      date: yesterdayKey,
      mealType: "breakfast",
      name: "Porridge de avena con plátano y proteína whey",
      grams: 320,
      calories: 490,
      protein: 34.5,
      carbs: 62.0,
      fat: 10.2,
      fiber: 7.8,
      source: "recipe",
      createdAt: yesterday.toISOString(),
    },
    {
      id: generateId("meal"),
      date: yesterdayKey,
      mealType: "lunch",
      name: "Pechuga de pollo a la plancha con arroz basmati y brócoli",
      grams: 430,
      calories: 615,
      protein: 52.0,
      carbs: 68.0,
      fat: 12.5,
      fiber: 6.5,
      source: "search",
      createdAt: yesterday.toISOString(),
    },
    {
      id: generateId("meal"),
      date: yesterdayKey,
      mealType: "dinner",
      name: "Merluza al horno con patata panadera y ensalada verde",
      grams: 390,
      calories: 520,
      protein: 41.0,
      carbs: 46.0,
      fat: 17.0,
      fiber: 5.4,
      source: "manual",
      createdAt: yesterday.toISOString(),
    },
  ];

  const twoDaysAgoMeals: MealEntry[] = [
    {
      id: generateId("meal"),
      date: twoDaysAgoKey,
      mealType: "lunch",
      name: "Lentejas estofadas con verduras y arroz integral",
      grams: 380,
      calories: 540,
      protein: 26.4,
      carbs: 78.2,
      fat: 11.0,
      fiber: 14.5,
      source: "search",
      createdAt: twoDaysAgo.toISOString(),
    },
    {
      id: generateId("meal"),
      date: twoDaysAgoKey,
      mealType: "dinner",
      name: "Tortilla francesa de 3 huevos con espárragos y pan centeno",
      grams: 280,
      calories: 465,
      protein: 28.5,
      carbs: 29.0,
      fat: 25.0,
      fiber: 4.8,
      source: "manual",
      createdAt: twoDaysAgo.toISOString(),
    },
  ];

  const dailyLogs: Record<string, DailyLog> = {
    [todayKey]: {
      date: todayKey,
      meals: todayMeals,
      water: {
        date: todayKey,
        consumedMl: 1500,
        targetMl: waterTargetMl,
        entries: [
          { id: generateId("w"), amountMl: 500, timestamp: isoNow },
          { id: generateId("w"), amountMl: 500, timestamp: isoNow },
          { id: generateId("w"), amountMl: 500, timestamp: isoNow },
        ],
      },
      weightKg: 74.8,
      updatedAt: isoNow,
    },
    [yesterdayKey]: {
      date: yesterdayKey,
      meals: yesterdayMeals,
      water: {
        date: yesterdayKey,
        consumedMl: waterTargetMl,
        targetMl: waterTargetMl,
        entries: [
          {
            id: generateId("w"),
            amountMl: waterTargetMl,
            timestamp: yesterday.toISOString(),
          },
        ],
      },
      weightKg: 75.0,
      updatedAt: yesterday.toISOString(),
    },
    [twoDaysAgoKey]: {
      date: twoDaysAgoKey,
      meals: twoDaysAgoMeals,
      water: {
        date: twoDaysAgoKey,
        consumedMl: 2000,
        targetMl: waterTargetMl,
        entries: [
          {
            id: generateId("w"),
            amountMl: 2000,
            timestamp: twoDaysAgo.toISOString(),
          },
        ],
      },
      weightKg: 75.1,
      updatedAt: twoDaysAgo.toISOString(),
    },
  };

  const savedRecipes: SavedRecipe[] = [
    {
      id: generateId("rec"),
      name: "Porridge proteico de avena y plátano",
      mealType: "breakfast",
      servings: 1,
      ingredients: [
        {
          name: "Copos de avena",
          grams: 60,
          calories: 228,
          protein: 8.1,
          carbs: 39.6,
          fat: 4.2,
        },
        {
          name: "Proteína Whey",
          grams: 30,
          calories: 118,
          protein: 24.0,
          carbs: 2.1,
          fat: 1.5,
        },
        {
          name: "Plátano maduro",
          grams: 100,
          calories: 89,
          protein: 1.1,
          carbs: 22.8,
          fat: 0.3,
        },
      ],
      totalCalories: 435,
      totalProtein: 33.2,
      totalCarbs: 64.5,
      totalFat: 6.0,
      isFavorite: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: generateId("rec"),
      name: "Bol mediterráneo de salmón y quinoa",
      mealType: "lunch",
      servings: 1,
      ingredients: [
        {
          name: "Salmón fresco",
          grams: 160,
          calories: 333,
          protein: 32.0,
          carbs: 0,
          fat: 21.4,
        },
        {
          name: "Quinoa cocida",
          grams: 150,
          calories: 180,
          protein: 6.6,
          carbs: 32.0,
          fat: 2.9,
        },
        {
          name: "Aguacate",
          grams: 60,
          calories: 96,
          protein: 1.2,
          carbs: 5.1,
          fat: 8.8,
        },
      ],
      totalCalories: 609,
      totalProtein: 39.8,
      totalCarbs: 37.1,
      totalFat: 33.1,
      isFavorite: true,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];

  return {
    dailyLogs,
    savedRecipes,
    favoriteFoodIds: ["pechuga-pollo", "huevo-gallina", "aguacate", "avena-copos"],
  };
}

function computeStreakStats(dailyLogs: Record<string, DailyLog>): StreakStats {
  const loggedDates = Object.values(dailyLogs)
    .filter((log) => log.meals.length > 0 || log.water.consumedMl > 0)
    .map((log) => log.date)
    .sort();

  if (loggedDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalDaysLogged: 0,
      activeToday: false,
    };
  }

  const dateSet = new Set(loggedDates);
  const todayKey = formatDateKey(new Date());
  const activeToday = dateSet.has(todayKey);

  // Calcular racha actual contando hacia atrás desde hoy o ayer
  let currentStreak = 0;
  const cursor = new Date();
  if (!activeToday) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dateSet.has(formatDateKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Calcular racha más larga histórica
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;
  for (const dateStr of loggedDates) {
    const time = new Date(`${dateStr}T12:00:00Z`).getTime();
    if (prevTime !== null && Math.round((time - prevTime) / 86400000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = time;
  }

  return {
    currentStreak,
    longestStreak,
    totalDaysLogged: loggedDates.length,
    activeToday,
    lastLoggedDate: loggedDates[loggedDates.length - 1],
  };
}

// ============================================================================
// Contrato del Contexto React
// ============================================================================

export interface NutritionStoreContextValue {
  hydrated: boolean;
  authHydrated: boolean;
  isCloudConnected: boolean;
  cloudUserEmail: string | null;
  cloudUserId: string | null;
  selectedDate: string;
  setSelectedDate: (date: string) => void;

  profile: UserProfile;
  goals: MetabolicGoals;
  subscription: SubscriptionPlan;
  aiUsage: AiMonthlyUsage;
  dailyLogs: Record<string, DailyLog>;
  progressPhotos: ProgressPhoto[];
  savedRecipes: SavedRecipe[];
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  recentFoodIds: string[];
  savedFoodsCatalog: Record<string, FoodItem>;
  favoriteFoods: FoodItem[];
  recentFoods: FoodItem[];
  streak: StreakStats;

  canUseAi: boolean;
  remainingAiAnalyses: number;
  trialUsed: boolean;
  trialExpired: boolean;
  trialEndsAt: string | null;
  trialDaysLeft: number | null;

  cloudSyncStatus: "idle" | "syncing" | "saving" | "synced" | "error";
  lastCloudSyncAt: string | null;
  cloudDailyBackups: CloudDailyBackupItem[];
  syncNowToCloud: () => Promise<{
    ok: boolean;
    updatedAt?: string;
    error?: string;
  }>;
  restoreFromCloudBackup: (
    backupKey?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshAiQuota: () => Promise<{
    used: number;
    limit: number | null;
    remaining: number | null;
    isPro: boolean;
  } | null>;

  healthConnectConnected: boolean;
  connectHealthConnect: () => Promise<{ ok: boolean; message: string }>;
  disconnectHealthConnect: () => void;
  syncBodyFromHealthConnect: (daysBack?: number) => Promise<{
    ok: boolean;
    count: number;
    latestWeightKg?: number;
    latestBodyFatPct?: number;
    metrics: HealthConnectBodyMetric[];
    message: string;
  }>;

  updateProfile: (
    patch: Partial<UserProfile>,
    recalculateGoals?: boolean
  ) => void;
  updateGoals: (goals: Partial<MetabolicGoals>) => void;
  updateSubscription: (patch: Partial<SubscriptionPlan>) => void;
  activateProSubscription: (info?: {
    customerId?: string;
    status?: "active" | "trialing";
    provider?: "stripe" | "google_play" | "manual";
    trialUsed?: boolean;
    trialEndsAt?: string;
    cancelAtPeriodEnd?: boolean;
    testMode?: boolean;
    email?: string;
    userId?: string;
  }) => void;
  refreshSubscriptionStatus: (
    email?: string,
    userId?: string
  ) => Promise<{
    active: boolean;
    tier: "pro" | "free";
    status?: string;
    provider?: string;
    trialUsed?: boolean;
    trialEndsAt?: string;
    cancelAtPeriodEnd?: boolean;
    customerId?: string;
    testMode?: boolean;
  }>;
  signOutAndResetSession: () => Promise<void>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  incrementAiUsage: () => void;

  getDailyLog: (date?: string) => DailyLog;
  addMealEntry: (
    entry: Omit<MealEntry, "id" | "createdAt">,
    date?: string
  ) => MealEntry;
  updateMealEntry: (
    date: string,
    entryId: string,
    patch: Partial<MealEntry>
  ) => void;
  deleteMealEntry: (date: string, entryId: string) => void;
  deleteDailyLog: (date: string) => void;
  setDailyWeight: (weightKg: number, date?: string) => void;
  setDailyBodyFat: (bodyFatPercent: number, date?: string) => void;

  addWater: (amountMl: number, date?: string) => void;
  resetWater: (date?: string) => void;

  addProgressPhoto: (
    photo: Omit<ProgressPhoto, "id" | "createdAt">
  ) => ProgressPhoto;
  deleteProgressPhoto: (id: string) => void;

  saveRecipe: (
    recipe: Omit<SavedRecipe, "id" | "createdAt" | "updatedAt">
  ) => SavedRecipe;
  deleteRecipe: (id: string) => void;
  logRecipeToDay: (
    recipeId: string,
    mealType?: MealType,
    date?: string
  ) => void;

  addCustomFood: (food: Omit<FoodItem, "id" | "isCustom">) => FoodItem;
  removeCustomFood: (id: string) => void;
  registerRecentFood: (food: FoodItem) => void;
  toggleFavoriteFood: (foodOrId: FoodItem | string) => void;
  toggleFavorite: (foodOrId: FoodItem | string) => void;

  loadSampleData: () => void;
  exportBackupJson: () => string;
  importBackupJson: (jsonString: string) => { ok: boolean; error?: string };
  clearAllData: () => Promise<void>;
}

const NutritionContext = createContext<NutritionStoreContextValue | null>(null);

export function NutritionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [authHydrated, setAuthHydrated] = useState(
    () => !isSupabaseConfigured()
  );
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null);
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [healthConnectConnected, setHealthConnectConnected] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    "idle" | "syncing" | "saving" | "synced" | "error"
  >("idle");
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [cloudDailyBackups, setCloudDailyBackups] = useState<
    CloudDailyBackupItem[]
  >([]);
  const [trialUsed, setTrialUsed] = useState(false);
  const [trialExpired, setTrialExpired] = useState(false);
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);
  const cloudLoadedForUserRef = useRef<string | null>(null);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateKey(new Date())
  );

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [goals, setGoals] = useState<MetabolicGoals>(DEFAULT_GOALS);
  const [subscription, setSubscription] =
    useState<SubscriptionPlan>(DEFAULT_FREE_PLAN);
  const [aiUsage, setAiUsage] = useState<AiMonthlyUsage>(() => ({
    monthKey: getCurrentMonthKey(),
    count: 0,
  }));

  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>({});
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>([]);
  const [favoriteFoodIds, setFavoriteFoodIds] = useState<string[]>([]);
  const [recentFoodIds, setRecentFoodIds] = useState<string[]>([]);
  const [savedFoodsCatalog, setSavedFoodsCatalog] = useState<
    Record<string, FoodItem>
  >({});

  // 1. Hidratación inicial desde localStorage (metadatos rápidos) e IndexedDB (datos grandes)
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const hcFlag = window.localStorage.getItem(STORAGE_KEY_HC);
        if (hcFlag === "true" && active) {
          setHealthConnectConnected(true);
        }

        const rawMeta = window.localStorage.getItem(STORAGE_KEY_META);
        if (rawMeta) {
          const parsed = JSON.parse(rawMeta) as Partial<PersistedMeta>;
          if (parsed.profile && active) setProfile(parsed.profile);
          if (parsed.goals && active) setGoals(parsed.goals);
          // Nunca hidratar PRO sin sesión confirmada; se valida al confirmar sesión Supabase
          if (parsed.aiUsage && active) {
            const currentMonth = getCurrentMonthKey();
            setAiUsage(
              parsed.aiUsage.monthKey === currentMonth
                ? parsed.aiUsage
                : { monthKey: currentMonth, count: 0 }
            );
          }
          if (Array.isArray(parsed.favoriteFoodIds) && active) {
            setFavoriteFoodIds(parsed.favoriteFoodIds);
          }
          if (Array.isArray(parsed.recentFoodIds) && active) {
            setRecentFoodIds(parsed.recentFoodIds);
          }
          if (
            parsed.savedFoodsCatalog &&
            typeof parsed.savedFoodsCatalog === "object" &&
            active
          ) {
            setSavedFoodsCatalog(parsed.savedFoodsCatalog);
          }
        }

        const [
          storedLogs,
          storedPhotos,
          storedRecipes,
          storedCustomFoods,
          storedCatalog,
          storedRecents,
        ] = await Promise.all([
          idbGet<Record<string, DailyLog>>("dailyLogs"),
          idbGet<ProgressPhoto[]>("progressPhotos"),
          idbGet<SavedRecipe[]>("savedRecipes"),
          idbGet<FoodItem[]>("customFoods"),
          idbGet<Record<string, FoodItem>>("savedFoodsCatalog"),
          idbGet<string[]>("recentFoodIds"),
        ]);

        if (!active) return;
        if (storedLogs) setDailyLogs(storedLogs);
        if (storedPhotos) setProgressPhotos(storedPhotos);
        if (storedRecipes) setSavedRecipes(storedRecipes);
        if (storedCustomFoods) setCustomFoods(storedCustomFoods);
        if (storedCatalog && typeof storedCatalog === "object") {
          setSavedFoodsCatalog((prev) => ({ ...prev, ...storedCatalog }));
        }
        if (Array.isArray(storedRecents) && storedRecents.length > 0) {
          setRecentFoodIds((prev) =>
            Array.from(new Set([...storedRecents, ...prev])).slice(0, 40)
          );
        }
      } catch {
        // Fallback silencioso a estado limpio
      } finally {
        if (active) setHydrated(true);
      }
    }

    hydrate();

    // Comprobar sesión opcional de Supabase sin bloquear el arranque local
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (!active) return;
          let session = data.session;
          // Si el token guardado está caducado o a punto de caducar, refrescarlo proactivamente
          if (
            session?.expires_at &&
            session.expires_at * 1000 <= Date.now() + 90_000
          ) {
            try {
              const { data: refreshed } = await supabase.auth.refreshSession();
              if (refreshed.session) session = refreshed.session;
            } catch {
              // Mantener sesión actual si no hay red
            }
          }
          if (!active) return;
          const user = session?.user;
          if (user) {
            setCloudUserEmail(user.email ?? null);
            setCloudUserId(user.id ?? null);
            const cached = readCachedSubscriptionForUser(user.id, user.email);
            setSubscription(cached ?? DEFAULT_FREE_PLAN);
          } else {
            setCloudUserEmail(null);
            setCloudUserId(null);
            setSubscription(DEFAULT_FREE_PLAN);
            clearCachedSubscriptionFromStorage();
          }
          setAuthHydrated(true);
        })
        .catch(() => {
          if (active) setAuthHydrated(true);
        });

      const {
        data: { subscription: authSub },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        const user = session?.user;
        if (event === "SIGNED_OUT" || !user) {
          setCloudUserEmail(null);
          setCloudUserId(null);
          setSubscription(DEFAULT_FREE_PLAN);
          clearCachedSubscriptionFromStorage();
        } else {
          setCloudUserEmail(user.email ?? null);
          setCloudUserId(user.id ?? null);
          const cached = readCachedSubscriptionForUser(user.id, user.email);
          setSubscription((prev) => {
            // Conservar PRO activo si ya pertenecía a este mismo usuario
            if (prev.tier === "pro" && cached?.tier === "pro") return prev;
            return cached ?? DEFAULT_FREE_PLAN;
          });
        }
        setAuthHydrated(true);
      });

      return () => {
        active = false;
        authSub.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  // 2. Persistencia automática ligera en localStorage (suscripción vinculada estrictamente al usuario)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const hasSession = Boolean(cloudUserId || cloudUserEmail);
      const meta: PersistedMeta = {
        profile,
        goals,
        ...(hasSession
          ? {
              subscription,
              subscriptionOwner: {
                userId: cloudUserId ?? undefined,
                email: cloudUserEmail ?? undefined,
              },
            }
          : {}),
        aiUsage,
        favoriteFoodIds,
        recentFoodIds,
        savedFoodsCatalog,
      };
      window.localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta));
    } catch {
      // Ignorar si almacenamiento privado está lleno
    }
  }, [
    hydrated,
    profile,
    goals,
    subscription,
    cloudUserId,
    cloudUserEmail,
    aiUsage,
    favoriteFoodIds,
    recentFoodIds,
    savedFoodsCatalog,
  ]);

  // 3. Persistencia automática en IndexedDB (sin límite de 5MB)
  useEffect(() => {
    if (!hydrated) return;
    void idbSet("dailyLogs", dailyLogs);
  }, [hydrated, dailyLogs]);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet("progressPhotos", progressPhotos);
  }, [hydrated, progressPhotos]);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet("savedRecipes", savedRecipes);
  }, [hydrated, savedRecipes]);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet("customFoods", customFoods);
  }, [hydrated, customFoods]);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet("savedFoodsCatalog", savedFoodsCatalog);
  }, [hydrated, savedFoodsCatalog]);

  useEffect(() => {
    if (!hydrated) return;
    void idbSet("recentFoodIds", recentFoodIds);
  }, [hydrated, recentFoodIds]);

  // Acciones del perfil y metas
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>, recalculateGoals = true) => {
      setProfile((prev) => {
        const next: UserProfile = {
          ...prev,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        if (recalculateGoals) {
          setGoals(calculateMetabolicGoals(next));
        }
        return next;
      });
    },
    []
  );

  const updateGoals = useCallback((patch: Partial<MetabolicGoals>) => {
    setGoals((prev) => ({ ...prev, ...patch, isCustom: true }));
  }, []);

  const updateSubscription = useCallback((patch: Partial<SubscriptionPlan>) => {
    setSubscription((prev) => ({ ...prev, ...patch }));
  }, []);

  const activateProSubscription = useCallback(
    (info?: {
      customerId?: string;
      status?: "active" | "trialing";
      provider?: "stripe" | "google_play" | "manual";
      trialUsed?: boolean;
      trialEndsAt?: string;
      cancelAtPeriodEnd?: boolean;
      testMode?: boolean;
      email?: string;
      userId?: string;
    }) => {
      const ownerEmail = (info?.email ?? cloudUserEmail ?? "").trim() || undefined;
      const ownerId = (info?.userId ?? cloudUserId ?? "").trim() || undefined;
      setSubscription((prev) => {
        const next: SubscriptionPlan = {
          ...prev,
          tier: "pro",
          status: info?.status ?? "active",
          provider: info?.provider ?? (prev.provider && prev.provider !== "none" ? prev.provider : "stripe"),
          interval: prev.interval ?? "monthly",
          ...(info?.customerId ? { stripeCustomerId: info.customerId } : {}),
          ...(info?.trialUsed !== undefined ? { trialUsed: info.trialUsed } : {}),
          ...(info?.trialEndsAt !== undefined
            ? { trialEndsAt: info.trialEndsAt, currentPeriodEnd: info.trialEndsAt }
            : {}),
          ...(info?.cancelAtPeriodEnd !== undefined
            ? { cancelAtPeriodEnd: info.cancelAtPeriodEnd }
            : {}),
          ...(info?.testMode !== undefined ? { testMode: info.testMode } : {}),
        };
        if (ownerEmail || ownerId) {
          try {
            const raw = window.localStorage.getItem(STORAGE_KEY_META);
            const parsed = raw ? (JSON.parse(raw) as Partial<PersistedMeta>) : {};
            window.localStorage.setItem(
              STORAGE_KEY_META,
              JSON.stringify({
                ...parsed,
                subscription: next,
                subscriptionOwner: { userId: ownerId, email: ownerEmail },
              })
            );
          } catch {
            // ignorar
          }
        }
        return next;
      });
    },
    [cloudUserEmail, cloudUserId]
  );

  const signOutAndResetSession = useCallback(async () => {
    setCloudUserEmail(null);
    setCloudUserId(null);
    setSubscription(DEFAULT_FREE_PLAN);
    setTrialUsed(false);
    setTrialExpired(false);
    setTrialEndsAt(null);
    setTrialDaysLeft(null);
    setCloudSyncStatus("idle");
    setLastCloudSyncAt(null);
    setCloudDailyBackups([]);
    cloudLoadedForUserRef.current = null;
    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    clearCachedSubscriptionFromStorage();

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignorar errores de red al cerrar sesión
      }
    }
  }, []);

  const refreshSubscriptionStatus = useCallback(
    async (email?: string, userId?: string) => {
      const targetEmail = (email ?? cloudUserEmail ?? "").trim();
      const targetUserId = (userId ?? cloudUserId ?? "").trim();
      if (!targetEmail && !targetUserId) {
        setSubscription(DEFAULT_FREE_PLAN);
        clearCachedSubscriptionFromStorage();
        return {
          active: false,
          tier: "free" as const,
          status: "inactive",
        };
      }

      try {
        const params = new URLSearchParams();
        if (targetEmail) params.set("email", targetEmail);
        if (targetUserId) params.set("userId", targetUserId);
        const res = await fetchWithAuth(`/api/billing/status?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          return {
            active:
              subscription.tier === "pro" &&
              (subscription.status === "active" ||
                subscription.status === "trialing"),
            tier: subscription.tier,
            status: subscription.status,
            customerId: subscription.stripeCustomerId,
            testMode: subscription.testMode,
          };
        }
        const data = (await res.json()) as {
          active?: boolean;
          tier?: "pro" | "free";
          status?: "active" | "trialing" | "past_due" | "canceled" | "inactive";
          provider?: "stripe" | "google_play" | "manual";
          trialUsed?: boolean;
          trialExpired?: boolean;
          trialEndsAt?: string;
          daysLeft?: number;
          trialDaysLeft?: number;
          cancelAtPeriodEnd?: boolean;
          customerId?: string;
          testMode?: boolean;
        };

        const resolvedDaysLeft =
          typeof data.trialDaysLeft === "number"
            ? data.trialDaysLeft
            : typeof data.daysLeft === "number"
              ? data.daysLeft
              : null;

        setTrialUsed(Boolean(data.trialUsed));
        setTrialExpired(Boolean(data.trialExpired));
        setTrialEndsAt(data.trialEndsAt ?? null);
        setTrialDaysLeft(resolvedDaysLeft);

        if (data.active) {
          const proStatus = data.status === "trialing" ? "trialing" : "active";
          activateProSubscription({
            customerId: data.customerId,
            status: proStatus,
            provider: data.provider,
            trialUsed: data.trialUsed,
            trialEndsAt: data.trialEndsAt,
            cancelAtPeriodEnd: data.cancelAtPeriodEnd,
            testMode: data.testMode,
            email: targetEmail || undefined,
            userId: targetUserId || undefined,
          });
          return {
            active: true,
            tier: "pro" as const,
            status: proStatus,
            provider: data.provider,
            trialUsed: data.trialUsed,
            trialExpired: false,
            trialEndsAt: data.trialEndsAt,
            trialDaysLeft: resolvedDaysLeft ?? undefined,
            cancelAtPeriodEnd: data.cancelAtPeriodEnd,
            customerId: data.customerId,
            testMode: data.testMode,
          };
        }

        // El servidor confirma que NO tiene suscripción activa en el modo actual -> volver a Free (conservando trialUsed/trialEndsAt)
        const nextFree: SubscriptionPlan = {
          ...DEFAULT_FREE_PLAN,
          status: data.trialExpired ? "canceled" : "inactive",
          ...(data.trialUsed !== undefined ? { trialUsed: data.trialUsed } : {}),
          ...(data.trialEndsAt ? { trialEndsAt: data.trialEndsAt } : {}),
        };
        setSubscription(nextFree);
        if (targetEmail || targetUserId) {
          try {
            const raw = window.localStorage.getItem(STORAGE_KEY_META);
            const parsed = raw ? (JSON.parse(raw) as Partial<PersistedMeta>) : {};
            window.localStorage.setItem(
              STORAGE_KEY_META,
              JSON.stringify({
                ...parsed,
                subscription: nextFree,
                subscriptionOwner: {
                  userId: targetUserId || undefined,
                  email: targetEmail || undefined,
                },
              })
            );
          } catch {
            // ignorar
          }
        } else {
          clearCachedSubscriptionFromStorage();
        }
        return {
          active: false,
          tier: "free" as const,
          status: data.status ?? "inactive",
          provider: data.provider,
          trialUsed: data.trialUsed,
          trialExpired: Boolean(data.trialExpired),
          trialEndsAt: data.trialEndsAt,
          trialDaysLeft: resolvedDaysLeft ?? undefined,
          cancelAtPeriodEnd: data.cancelAtPeriodEnd,
          customerId: data.customerId,
          testMode: data.testMode,
        };
      } catch {
        return {
          active: subscription.tier === "pro" && subscription.status === "active",
          tier: subscription.tier,
          status: subscription.status,
          customerId: subscription.stripeCustomerId,
          testMode: subscription.testMode,
        };
      }
    },
    [
      cloudUserEmail,
      cloudUserId,
      subscription.tier,
      subscription.status,
      subscription.stripeCustomerId,
      subscription.testMode,
      activateProSubscription,
    ]
  );

  // Auto-sincronizar estado PRO cuando el usuario inicia sesión con Supabase
  useEffect(() => {
    if (!hydrated) return;
    if (!cloudUserEmail && !cloudUserId) return;
    void refreshSubscriptionStatus(cloudUserEmail ?? undefined, cloudUserId ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, cloudUserEmail, cloudUserId]);

  const incrementAiUsage = useCallback(() => {
    const currentMonth = getCurrentMonthKey();
    setAiUsage((prev) =>
      prev.monthKey === currentMonth
        ? { monthKey: currentMonth, count: prev.count + 1 }
        : { monthKey: currentMonth, count: 1 }
    );
  }, []);

  // Diario y comidas
  const getDailyLog = useCallback(
    (date: string = selectedDate): DailyLog => {
      return dailyLogs[date] ?? createEmptyDailyLog(date, goals.waterMl);
    },
    [dailyLogs, selectedDate, goals.waterMl]
  );

  const addMealEntry = useCallback(
    (entry: Omit<MealEntry, "id" | "createdAt">, date?: string): MealEntry => {
      const targetDate = date || entry.date || selectedDate;
      const created: MealEntry = {
        ...entry,
        date: targetDate,
        id: generateId("meal"),
        createdAt: new Date().toISOString(),
      };
      setDailyLogs((prev) => {
        const existing =
          prev[targetDate] ?? createEmptyDailyLog(targetDate, goals.waterMl);
        return {
          ...prev,
          [targetDate]: {
            ...existing,
            meals: [...existing.meals, created],
            updatedAt: new Date().toISOString(),
          },
        };
      });

      // Registrar automáticamente en Recientes + Catálogo persistente
      const safeGrams = Math.max(1, Number(entry.grams) || 100);
      const factor = 100 / safeGrams;
      const foodId =
        entry.foodId?.trim() ||
        `recent_${entry.name
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "")
          .slice(0, 48)}`;

      if (foodId) {
        const fallbackSnapshot: FoodItem = {
          id: foodId,
          name: entry.name,
          imageUrl: entry.imageUrl,
          category: "otros",
          caloriesPer100g: Math.max(0, Math.round(entry.calories * factor)),
          proteinPer100g: Math.max(
            0,
            Math.round(entry.protein * factor * 10) / 10
          ),
          carbsPer100g: Math.max(0, Math.round(entry.carbs * factor * 10) / 10),
          fatPer100g: Math.max(0, Math.round(entry.fat * factor * 10) / 10),
          ...(entry.fiber !== undefined
            ? {
                fiberPer100g: Math.max(
                  0,
                  Math.round(entry.fiber * factor * 10) / 10
                ),
              }
            : {}),
          defaultServingGrams: Math.round(safeGrams),
          servingLabel: `1 ración (${Math.round(safeGrams)}g)`,
          source:
            entry.source === "barcode"
              ? "openfoodfacts"
              : entry.source === "ai"
                ? "ai"
                : "user",
        };
        setSavedFoodsCatalog((prev) =>
          prev[foodId] ? prev : { ...prev, [foodId]: fallbackSnapshot }
        );
        setRecentFoodIds((prev) =>
          [foodId, ...prev.filter((id) => id !== foodId)].slice(0, 40)
        );
      }

      if (healthConnectConnected && isNativeHealthConnectAvailable()) {
        void syncNutritionToHealthConnect(created).catch(() => {});
      }

      return created;
    },
    [selectedDate, goals.waterMl, healthConnectConnected]
  );

  const updateMealEntry = useCallback(
    (date: string, entryId: string, patch: Partial<MealEntry>) => {
      setDailyLogs((prev) => {
        const existing = prev[date];
        if (!existing) return prev;
        return {
          ...prev,
          [date]: {
            ...existing,
            meals: existing.meals.map((m) =>
              m.id === entryId ? { ...m, ...patch } : m
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const deleteMealEntry = useCallback((date: string, entryId: string) => {
    setDailyLogs((prev) => {
      const existing = prev[date];
      if (!existing) return prev;
      return {
        ...prev,
        [date]: {
          ...existing,
          meals: existing.meals.filter((m) => m.id !== entryId),
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const deleteDailyLog = useCallback((date: string) => {
    setDailyLogs((prev) => {
      if (!(date in prev)) return prev;
      const next = { ...prev };
      delete next[date];
      return next;
    });
    setProgressPhotos((prev) => prev.filter((p) => p.date !== date));
  }, []);

  const setDailyWeight = useCallback(
    (weightKg: number, date: string = selectedDate) => {
      setDailyLogs((prev) => {
        const existing =
          prev[date] ?? createEmptyDailyLog(date, goals.waterMl);
        return {
          ...prev,
          [date]: {
            ...existing,
            weightKg,
            updatedAt: new Date().toISOString(),
          },
        };
      });
      setProfile((prev) => ({
        ...prev,
        weightKg,
        updatedAt: new Date().toISOString(),
      }));
    },
    [selectedDate, goals.waterMl]
  );

  const setDailyBodyFat = useCallback(
    (bodyFatPercent: number, date: string = selectedDate) => {
      const rounded = Math.round(bodyFatPercent * 10) / 10;
      setDailyLogs((prev) => {
        const existing =
          prev[date] ?? createEmptyDailyLog(date, goals.waterMl);
        return {
          ...prev,
          [date]: {
            ...existing,
            bodyFatPercent: rounded,
            updatedAt: new Date().toISOString(),
          },
        };
      });
      setProfile((prev) => ({
        ...prev,
        bodyFatPercent: rounded,
        updatedAt: new Date().toISOString(),
      }));
    },
    [selectedDate, goals.waterMl]
  );

  // Hidratación
  const addWater = useCallback(
    (amountMl: number, date: string = selectedDate) => {
      const nowIso = new Date().toISOString();
      setDailyLogs((prev) => {
        const existing =
          prev[date] ?? createEmptyDailyLog(date, goals.waterMl);
        const nextConsumed = Math.max(0, existing.water.consumedMl + amountMl);
        return {
          ...prev,
          [date]: {
            ...existing,
            water: {
              ...existing.water,
              targetMl: goals.waterMl,
              consumedMl: nextConsumed,
              entries: [
                ...existing.water.entries,
                { id: generateId("w"), amountMl, timestamp: nowIso },
              ],
            },
            updatedAt: nowIso,
          },
        };
      });
      if (amountMl > 0 && healthConnectConnected && isNativeHealthConnectAvailable()) {
        void syncHydrationToHealthConnect(amountMl, nowIso).catch(() => {});
      }
    },
    [selectedDate, goals.waterMl, healthConnectConnected]
  );

  const resetWater = useCallback(
    (date: string = selectedDate) => {
      setDailyLogs((prev) => {
        const existing =
          prev[date] ?? createEmptyDailyLog(date, goals.waterMl);
        return {
          ...prev,
          [date]: {
            ...existing,
            water: {
              date,
              consumedMl: 0,
              targetMl: goals.waterMl,
              entries: [],
            },
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [selectedDate, goals.waterMl]
  );

  // Fotos de progreso
  const addProgressPhoto = useCallback(
    (photo: Omit<ProgressPhoto, "id" | "createdAt">): ProgressPhoto => {
      const created: ProgressPhoto = {
        ...photo,
        id: generateId("photo"),
        createdAt: new Date().toISOString(),
      };
      setProgressPhotos((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const deleteProgressPhoto = useCallback((id: string) => {
    setProgressPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // Recetas frecuentes
  const saveRecipe = useCallback(
    (
      recipe: Omit<SavedRecipe, "id" | "createdAt" | "updatedAt">
    ): SavedRecipe => {
      const nowIso = new Date().toISOString();
      const created: SavedRecipe = {
        ...recipe,
        id: generateId("rec"),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setSavedRecipes((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const deleteRecipe = useCallback((id: string) => {
    setSavedRecipes((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const logRecipeToDay = useCallback(
    (recipeId: string, mealType?: MealType, date: string = selectedDate) => {
      const recipe = savedRecipes.find((r) => r.id === recipeId);
      if (!recipe) return;
      const totalGrams = recipe.ingredients.reduce(
        (sum, ing) => sum + ing.grams,
        0
      );
      addMealEntry(
        {
          date,
          mealType: mealType ?? recipe.mealType,
          name: recipe.name,
          grams: totalGrams || 250,
          calories: Math.round(recipe.totalCalories / Math.max(1, recipe.servings)),
          protein:
            Math.round(
              (recipe.totalProtein / Math.max(1, recipe.servings)) * 10
            ) / 10,
          carbs:
            Math.round(
              (recipe.totalCarbs / Math.max(1, recipe.servings)) * 10
            ) / 10,
          fat:
            Math.round((recipe.totalFat / Math.max(1, recipe.servings)) * 10) /
            10,
          imageUrl: recipe.imageUrl,
          source: "recipe",
        },
        date
      );
    },
    [savedRecipes, selectedDate, addMealEntry]
  );

  // Alimentos personalizados, recientes y favoritos
  const addCustomFood = useCallback(
    (food: Omit<FoodItem, "id" | "isCustom">): FoodItem => {
      const created: FoodItem = {
        ...food,
        id: generateId("food"),
        isCustom: true,
        source: food.source ?? "custom",
      };
      setCustomFoods((prev) => [created, ...prev]);
      setSavedFoodsCatalog((prev) => ({ ...prev, [created.id]: created }));
      return created;
    },
    []
  );

  const removeCustomFood = useCallback((id: string) => {
    setCustomFoods((prev) => prev.filter((f) => f.id !== id));
    setFavoriteFoodIds((prev) => prev.filter((fid) => fid !== id));
    setRecentFoodIds((prev) => prev.filter((fid) => fid !== id));
    setSavedFoodsCatalog((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const registerRecentFood = useCallback((food: FoodItem) => {
    if (!food?.id) return;
    setSavedFoodsCatalog((prev) => ({ ...prev, [food.id]: food }));
    setRecentFoodIds((prev) =>
      [food.id, ...prev.filter((id) => id !== food.id)].slice(0, 40)
    );
  }, []);

  const toggleFavoriteFood = useCallback((foodOrId: FoodItem | string) => {
    const foodId = typeof foodOrId === "string" ? foodOrId : foodOrId.id;
    if (!foodId) return;
    if (typeof foodOrId !== "string") {
      setSavedFoodsCatalog((prev) => ({ ...prev, [foodOrId.id]: foodOrId }));
    }
    setFavoriteFoodIds((prev) =>
      prev.includes(foodId)
        ? prev.filter((id) => id !== foodId)
        : [foodId, ...prev]
    );
  }, []);

  // Sincronización bidireccional con Google Health Connect
  const syncBodyFromHealthConnect = useCallback(
    async (daysBack = 30) => {
      const res = await readBodyMetricsFromHealthConnect(daysBack);
      if (!res.ok || res.metrics.length === 0) {
        return {
          ok: res.ok,
          count: 0,
          metrics: res.metrics,
          message: res.message,
        };
      }

      const nowIso = new Date().toISOString();
      let latestWeightKg: number | undefined;
      let latestBodyFatPct: number | undefined;

      setDailyLogs((prev) => {
        const next = { ...prev };
        for (const metric of res.metrics) {
          if (!metric.date) continue;
          const existing =
            next[metric.date] ?? createEmptyDailyLog(metric.date, goals.waterMl);
          const fat = metric.bodyFatPct ?? metric.bodyFatPercent;
          const hasWeight =
            typeof metric.weightKg === "number" && metric.weightKg > 0;
          const hasFat = typeof fat === "number" && fat > 0;
          if (!hasWeight && !hasFat) continue;

          if (hasWeight) {
            latestWeightKg = metric.weightKg;
          }
          const roundedFat = hasFat ? Math.round(fat * 10) / 10 : undefined;
          if (roundedFat !== undefined) {
            latestBodyFatPct = roundedFat;
          }

          next[metric.date] = {
            ...existing,
            ...(hasWeight ? { weightKg: metric.weightKg } : {}),
            ...(roundedFat !== undefined ? { bodyFatPercent: roundedFat } : {}),
            updatedAt: nowIso,
          };
        }
        return next;
      });

      if (latestWeightKg !== undefined || latestBodyFatPct !== undefined) {
        const w = latestWeightKg;
        const f = latestBodyFatPct;
        setProfile((prev) => ({
          ...prev,
          ...(w !== undefined ? { weightKg: w } : {}),
          ...(f !== undefined ? { bodyFatPercent: f } : {}),
          updatedAt: nowIso,
        }));
      }

      return {
        ok: true,
        count: res.metrics.length,
        latestWeightKg,
        latestBodyFatPct,
        metrics: res.metrics,
        message: res.message,
      };
    },
    [goals.waterMl]
  );

  const connectHealthConnect = useCallback(async () => {
    const perm = await requestHealthConnectPermissions();
    if (!perm.granted) {
      return {
        ok: false,
        message:
          perm.message ||
          "No se concedieron los permisos de Google Health Connect.",
      };
    }

    setHealthConnectConnected(true);
    try {
      window.localStorage.setItem(STORAGE_KEY_HC, "true");
    } catch {
      // ignorar
    }

    void syncBodyFromHealthConnect(30);
    return {
      ok: true,
      message:
        perm.message ||
        "Google Health Connect conectado. Sincronización automática activada.",
    };
  }, [syncBodyFromHealthConnect]);

  const disconnectHealthConnect = useCallback(() => {
    setHealthConnectConnected(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY_HC);
    } catch {
      // ignorar
    }
  }, []);

  // Al arrancar la app, si Health Connect está conectado, sincronizar peso y grasa de los últimos 30 días
  useEffect(() => {
    if (!hydrated || !healthConnectConnected) return;
    if (!isNativeHealthConnectAvailable()) return;
    void syncBodyFromHealthConnect(30);
  }, [hydrated, healthConnectConnected, syncBodyFromHealthConnect]);

  // =========================================================================
  // Cuota mensual compartida de IA en servidor + Sincronización en la nube
  // =========================================================================
  const isProActiveNow =
    Boolean(cloudUserId || cloudUserEmail) &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const refreshAiQuota = useCallback(async () => {
    try {
      const res = await fetchWithAuth("/api/ai/quota", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        used?: number;
        limit?: number | null;
        remaining?: number | null;
        isPro?: boolean;
        month?: string;
      };
      const monthKey = data.month || getCurrentMonthKey();
      const used = Math.max(0, Number(data.used ?? 0));
      setAiUsage({ monthKey, count: used });
      if (data.isPro && (cloudUserId || cloudUserEmail) && subscription.tier !== "pro") {
        activateProSubscription({
          status: "active",
          email: cloudUserEmail ?? undefined,
          userId: cloudUserId ?? undefined,
        });
      }
      return {
        used,
        limit: data.limit ?? null,
        remaining: data.remaining ?? null,
        isPro: Boolean(data.isPro),
      };
    } catch {
      return null;
    }
  }, [cloudUserId, cloudUserEmail, subscription.tier, activateProSubscription]);

  const syncNowToCloud = useCallback(async () => {
    if (!cloudUserId) {
      return { ok: false, error: "Inicia sesión para guardar tu copia en la nube." };
    }
    setCloudSyncStatus("saving");
    const res = await saveCloudBackup(
      cloudUserId,
      {
        version: 3,
        updatedAt: new Date().toISOString(),
        profile,
        goals,
        dailyLogs,
        progressPhotos,
        savedRecipes,
        customFoods,
        favoriteFoodIds,
        recentFoodIds,
        savedFoodsCatalog,
      },
      { isPro: isProActiveNow }
    );
    if (res.ok) {
      setCloudSyncStatus("synced");
      setLastCloudSyncAt(res.updatedAt || new Date().toISOString());
      const backups = await listCloudDailyBackups(cloudUserId);
      setCloudDailyBackups(backups);
      return { ok: true, updatedAt: res.updatedAt };
    }
    setCloudSyncStatus("error");
    return { ok: false, error: res.error };
  }, [
    cloudUserId,
    isProActiveNow,
    profile,
    goals,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    customFoods,
    favoriteFoodIds,
    recentFoodIds,
    savedFoodsCatalog,
  ]);

  const restoreFromCloudBackup = useCallback(
    async (backupKey = "live") => {
      if (!cloudUserId) {
        return { ok: false, error: "Inicia sesión para restaurar tu copia en la nube." };
      }
      setCloudSyncStatus("syncing");
      const res = await loadCloudBackup(cloudUserId, backupKey, {
        isPro: isProActiveNow,
      });
      if (!res.ok || !res.payload) {
        setCloudSyncStatus("error");
        return { ok: false, error: res.error || "No se encontró copia en la nube." };
      }
      const p = res.payload;
      if (p.profile) setProfile(p.profile);
      if (p.goals) setGoals(p.goals);
      if (p.dailyLogs) setDailyLogs(p.dailyLogs);
      if (Array.isArray(p.savedRecipes)) setSavedRecipes(p.savedRecipes);
      if (Array.isArray(p.customFoods)) setCustomFoods(p.customFoods);
      if (Array.isArray(p.favoriteFoodIds)) setFavoriteFoodIds(p.favoriteFoodIds);
      if (Array.isArray(p.recentFoodIds)) setRecentFoodIds(p.recentFoodIds);
      if (p.savedFoodsCatalog && typeof p.savedFoodsCatalog === "object") {
        setSavedFoodsCatalog(p.savedFoodsCatalog);
      }
      setCloudSyncStatus("synced");
      setLastCloudSyncAt(res.updatedAt || new Date().toISOString());
      return { ok: true };
    },
    [cloudUserId, isProActiveNow]
  );

  // Al iniciar sesión: descargar snapshot "live" si el dispositivo está vacío/desactualizado + cargar copias diarias + cuota IA
  useEffect(() => {
    if (!hydrated || !cloudUserId) return;
    if (cloudLoadedForUserRef.current === cloudUserId) return;

    let cancelled = false;
    async function initCloudForUser(uid: string) {
      await refreshAiQuota();
      const backups = await listCloudDailyBackups(uid);
      if (!cancelled) setCloudDailyBackups(backups);

      const loaded = await loadCloudBackup(uid, "live", {
        isPro: isProActiveNow,
      });
      if (cancelled) return;

      if (loaded.ok && loaded.payload) {
        const localDaysCount = Object.keys(dailyLogs).length;
        const cloudDaysCount = Object.keys(loaded.payload.dailyLogs || {}).length;
        // Restaurar si el dispositivo está vacío o si la nube tiene más historial
        if (localDaysCount === 0 || cloudDaysCount > localDaysCount) {
          const p = loaded.payload;
          if (p.profile) setProfile(p.profile);
          if (p.goals) setGoals(p.goals);
          if (p.dailyLogs) {
            setDailyLogs((prev) => ({ ...p.dailyLogs, ...prev }));
          }
          if (Array.isArray(p.savedRecipes) && p.savedRecipes.length > 0) {
            setSavedRecipes((prev) => (prev.length > 0 ? prev : p.savedRecipes));
          }
          if (Array.isArray(p.customFoods) && p.customFoods.length > 0) {
            setCustomFoods((prev) => (prev.length > 0 ? prev : p.customFoods));
          }
          if (Array.isArray(p.favoriteFoodIds) && p.favoriteFoodIds.length > 0) {
            setFavoriteFoodIds((prev) =>
              Array.from(new Set([...prev, ...p.favoriteFoodIds]))
            );
          }
          if (Array.isArray(p.recentFoodIds) && p.recentFoodIds.length > 0) {
            setRecentFoodIds((prev) =>
              Array.from(new Set([...prev, ...p.recentFoodIds])).slice(0, 40)
            );
          }
          if (p.savedFoodsCatalog && typeof p.savedFoodsCatalog === "object") {
            setSavedFoodsCatalog((prev) => ({
              ...p.savedFoodsCatalog,
              ...prev,
            }));
          }
        }
        setLastCloudSyncAt(loaded.updatedAt || null);
        setCloudSyncStatus("synced");
      }

      cloudLoadedForUserRef.current = uid;
    }

    void initCloudForUser(cloudUserId);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, cloudUserId]);

  // Guardado automático silencioso con debounce de 1.5s en Supabase ("live", sin fotos)
  useEffect(() => {
    if (!hydrated || !cloudUserId) return;
    if (cloudLoadedForUserRef.current !== cloudUserId) return;

    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
    }

    cloudSyncTimerRef.current = setTimeout(() => {
      void syncNowToCloud();
    }, 1500);

    return () => {
      if (cloudSyncTimerRef.current) {
        clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [
    hydrated,
    cloudUserId,
    isProActiveNow,
    profile,
    goals,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    customFoods,
    favoriteFoodIds,
    recentFoodIds,
    savedFoodsCatalog,
    syncNowToCloud,
  ]);

  const signInWithGoogle = useCallback(async () => {
    return signInWithGoogleOAuth();
  }, []);

  // Listener nativo Android (Chrome Custom Tabs OAuth)
  useEffect(() => {
    const cleanup = setupNativeOAuthListener(() => {
      void refreshSubscriptionStatus();
      void refreshAiQuota();
    });
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restaurar compras activas de Google Play en segundo plano en Android nativo
  useEffect(() => {
    if (!hydrated || !cloudUserId) return;
    if (!isNativePlayBillingAvailable()) return;
    let cancelled = false;
    void restoreNativePlayBillingPurchases().then((res) => {
      if (!cancelled && res.active) {
        void refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId
        );
        void refreshAiQuota();
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, cloudUserId]);

  // Datos de ejemplo, backup JSON y borrado total
  const loadSampleData = useCallback(() => {
    const sample = buildSampleDataset(goals.waterMl);
    setDailyLogs((prev) => ({ ...prev, ...sample.dailyLogs }));
    setSavedRecipes((prev) =>
      prev.length > 0 ? prev : sample.savedRecipes
    );
    setFavoriteFoodIds((prev) =>
      Array.from(new Set([...prev, ...sample.favoriteFoodIds]))
    );
    setProfile((prev) => ({
      ...prev,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    }));
  }, [goals.waterMl]);

  const exportBackupJson = useCallback((): string => {
    const payload: NutrievolutionBackup = {
      version: 3,
      exportedAt: new Date().toISOString(),
      profile,
      goals,
      dailyLogs,
      progressPhotos,
      savedRecipes,
      customFoods,
      favoriteFoodIds,
      recentFoodIds,
      savedFoodsCatalog,
    };
    return JSON.stringify(payload, null, 2);
  }, [
    profile,
    goals,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    customFoods,
    favoriteFoodIds,
    recentFoodIds,
    savedFoodsCatalog,
  ]);

  const importBackupJson = useCallback(
    (jsonString: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonString) as Partial<NutrievolutionBackup>;
        if (!parsed || typeof parsed !== "object" || !parsed.profile) {
          return {
            ok: false,
            error: "El archivo no tiene el formato válido de Nutrievolution.",
          };
        }
        setProfile(parsed.profile);
        if (parsed.goals) setGoals(parsed.goals);
        if (parsed.dailyLogs) setDailyLogs(parsed.dailyLogs);
        if (Array.isArray(parsed.progressPhotos)) {
          setProgressPhotos(parsed.progressPhotos);
        }
        if (Array.isArray(parsed.savedRecipes)) {
          setSavedRecipes(parsed.savedRecipes);
        }
        if (Array.isArray(parsed.customFoods)) {
          setCustomFoods(parsed.customFoods);
        }
        if (Array.isArray(parsed.favoriteFoodIds)) {
          setFavoriteFoodIds(parsed.favoriteFoodIds);
        }
        if (Array.isArray(parsed.recentFoodIds)) {
          setRecentFoodIds(parsed.recentFoodIds);
        }
        if (
          parsed.savedFoodsCatalog &&
          typeof parsed.savedFoodsCatalog === "object"
        ) {
          setSavedFoodsCatalog(parsed.savedFoodsCatalog);
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "No se pudo leer el archivo JSON de copia de seguridad.",
        };
      }
    },
    []
  );

  const clearAllData = useCallback(async () => {
    await idbClearAll();
    try {
      window.localStorage.removeItem(STORAGE_KEY_META);
    } catch {
      // ignorar
    }
    setProfile({ ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() });
    setGoals(calculateMetabolicGoals(DEFAULT_PROFILE));
    setSubscription(DEFAULT_FREE_PLAN);
    setAiUsage({ monthKey: getCurrentMonthKey(), count: 0 });
    setDailyLogs({});
    setProgressPhotos([]);
    setSavedRecipes([]);
    setCustomFoods([]);
    setFavoriteFoodIds([]);
    setRecentFoodIds([]);
    setSavedFoodsCatalog({});
  }, []);

  const streak = useMemo(() => computeStreakStats(dailyLogs), [dailyLogs]);

  const { favoriteFoods, recentFoods } = useMemo(() => {
    const lookup = new Map<string, FoodItem>();
    for (const item of SPANISH_FOODS) {
      lookup.set(item.id, item);
    }
    for (const item of customFoods) {
      lookup.set(item.id, item);
    }
    for (const [id, item] of Object.entries(savedFoodsCatalog)) {
      if (item && item.name) {
        lookup.set(id, item);
      }
    }

    const favs: FoodItem[] = [];
    const seenFav = new Set<string>();
    for (const id of favoriteFoodIds) {
      if (seenFav.has(id)) continue;
      const found = lookup.get(id);
      if (found) {
        seenFav.add(id);
        favs.push(found);
      }
    }

    const recs: FoodItem[] = [];
    const seenRec = new Set<string>();
    for (const id of recentFoodIds) {
      if (seenRec.has(id)) continue;
      const found = lookup.get(id);
      if (found) {
        seenRec.add(id);
        recs.push(found);
      }
    }

    return { favoriteFoods: favs, recentFoods: recs };
  }, [customFoods, savedFoodsCatalog, favoriteFoodIds, recentFoodIds]);

  const hasAuthenticatedUser = Boolean(cloudUserId || cloudUserEmail);
  const effectiveSubscription: SubscriptionPlan = hasAuthenticatedUser
    ? subscription
    : DEFAULT_FREE_PLAN;

  const currentMonthCount =
    aiUsage.monthKey === getCurrentMonthKey() ? aiUsage.count : 0;
  const canUseAi = canUseAiAnalysis(effectiveSubscription, currentMonthCount);
  const remainingAiAnalyses = getRemainingAiAnalyses(
    effectiveSubscription,
    currentMonthCount
  );

  const value: NutritionStoreContextValue = useMemo(
    () => ({
      hydrated,
      authHydrated,
      isCloudConnected: isSupabaseConfigured() && Boolean(cloudUserEmail),
      cloudUserEmail,
      cloudUserId,
      selectedDate,
      setSelectedDate,
      profile,
      goals,
      subscription: effectiveSubscription,
      aiUsage,
      dailyLogs,
      progressPhotos,
      savedRecipes,
      customFoods,
      favoriteFoodIds,
      recentFoodIds,
      savedFoodsCatalog,
      favoriteFoods,
      recentFoods,
      streak,
      canUseAi,
      remainingAiAnalyses,
      trialUsed,
      trialExpired,
      trialEndsAt,
      trialDaysLeft,
      cloudSyncStatus,
      lastCloudSyncAt,
      cloudDailyBackups,
      syncNowToCloud,
      restoreFromCloudBackup,
      refreshAiQuota,
      healthConnectConnected,
      connectHealthConnect,
      disconnectHealthConnect,
      syncBodyFromHealthConnect,
      updateProfile,
      updateGoals,
      updateSubscription,
      activateProSubscription,
      refreshSubscriptionStatus,
      signOutAndResetSession,
      signInWithGoogle,
      incrementAiUsage,
      getDailyLog,
      addMealEntry,
      updateMealEntry,
      deleteMealEntry,
      deleteDailyLog,
      setDailyWeight,
      setDailyBodyFat,
      addWater,
      resetWater,
      addProgressPhoto,
      deleteProgressPhoto,
      saveRecipe,
      deleteRecipe,
      logRecipeToDay,
      addCustomFood,
      removeCustomFood,
      registerRecentFood,
      toggleFavoriteFood,
      toggleFavorite: toggleFavoriteFood,
      loadSampleData,
      exportBackupJson,
      importBackupJson,
      clearAllData,
    }),
    [
      hydrated,
      authHydrated,
      cloudUserEmail,
      cloudUserId,
      selectedDate,
      profile,
      goals,
      effectiveSubscription,
      aiUsage,
      dailyLogs,
      progressPhotos,
      savedRecipes,
      customFoods,
      favoriteFoodIds,
      recentFoodIds,
      savedFoodsCatalog,
      favoriteFoods,
      recentFoods,
      streak,
      canUseAi,
      remainingAiAnalyses,
      trialUsed,
      trialExpired,
      trialEndsAt,
      trialDaysLeft,
      cloudSyncStatus,
      lastCloudSyncAt,
      cloudDailyBackups,
      syncNowToCloud,
      restoreFromCloudBackup,
      refreshAiQuota,
      healthConnectConnected,
      connectHealthConnect,
      disconnectHealthConnect,
      syncBodyFromHealthConnect,
      updateProfile,
      updateGoals,
      updateSubscription,
      activateProSubscription,
      refreshSubscriptionStatus,
      signOutAndResetSession,
      signInWithGoogle,
      incrementAiUsage,
      getDailyLog,
      addMealEntry,
      updateMealEntry,
      deleteMealEntry,
      deleteDailyLog,
      setDailyWeight,
      setDailyBodyFat,
      addWater,
      resetWater,
      addProgressPhoto,
      deleteProgressPhoto,
      saveRecipe,
      deleteRecipe,
      logRecipeToDay,
      addCustomFood,
      removeCustomFood,
      registerRecentFood,
      toggleFavoriteFood,
      loadSampleData,
      exportBackupJson,
      importBackupJson,
      clearAllData,
    ]
  );

  return React.createElement(NutritionContext.Provider, { value }, children);
}

export function useNutritionStore(): NutritionStoreContextValue {
  const ctx = useContext(NutritionContext);
  if (!ctx) {
    throw new Error(
      "useNutritionStore debe usarse dentro de <NutritionProvider>."
    );
  }
  return ctx;
}
