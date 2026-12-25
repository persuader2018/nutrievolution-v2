import type {
  BillingProvider,
  SubscriptionPlan,
} from "@/types/nutrition";
import { fetchWithAuth } from "@/lib/cloudSync";

export const FREE_MONTHLY_AI_LIMIT = 5;
export const PRO_LAUNCH_PRICE_EUR = 0;
export const PRO_LAUNCH_MONTHS = 3;
export const PRO_MONTHLY_PRICE_EUR = 1.99;
export const PRO_YEARLY_PRICE_EUR = 19.99;

export const PLAY_SKU_MONTHLY = "nutrievolution_pro_monthly";
export const PLAY_SKU_YEARLY = "nutrievolution_pro_yearly";

export const PLAY_STORE_APP_URL =
  "https://play.google.com/store/apps/details?id=app.vercel.nutrievolution_ten";
export const PLAY_SUBSCRIPTIONS_MANAGE_URL =
  "https://play.google.com/store/account/subscriptions?sku=nutrievolution_pro_monthly&package=app.vercel.nutrievolution_ten";

export const ENABLE_GOOGLE_PLAY_BILLING = true;
export const ENABLE_REAL_PAYMENTS = true;

export const PRO_LAUNCH_OFFER_SUMMARY =
  "3 meses gratis sin compromiso y después 1,99 €/mes en Google Play.";

export const DEFAULT_FREE_PLAN: SubscriptionPlan = {
  tier: "free",
  status: "inactive",
  provider: "none",
  monthlyAiLimit: FREE_MONTHLY_AI_LIMIT,
  priceMonthlyEur: PRO_MONTHLY_PRICE_EUR,
  priceYearlyEur: PRO_YEARLY_PRICE_EUR,
};

export interface NativePlayBillingProductDetails {
  available: boolean;
  productId: string;
  title?: string;
  description?: string;
  formattedPrice?: string;
  hasFreeTrial: boolean;
  freeTrialPeriod?: string;
}

export interface NativePlayPurchaseResult {
  ok: boolean;
  active?: boolean;
  canceled?: boolean;
  productId?: string;
  purchaseToken?: string;
  orderId?: string;
  error?: string;
}

interface PlayBillingBridgePlugin {
  isAvailable?: () => Promise<{ available?: boolean }>;
  getProductDetails?: (payload?: {
    productId?: string;
  }) => Promise<{
    available?: boolean;
    productId?: string;
    title?: string;
    description?: string;
    formattedPrice?: string;
    hasFreeTrial?: boolean;
    freeTrialPeriod?: string;
  }>;
  purchaseSubscription?: (payload?: {
    productId?: string;
  }) => Promise<{
    ok?: boolean;
    canceled?: boolean;
    productId?: string;
    purchaseToken?: string;
    orderId?: string;
    error?: string;
  }>;
  restorePurchases?: () => Promise<{
    active?: boolean;
    purchases?: Array<{
      productId?: string;
      purchaseToken?: string;
      orderId?: string;
      active?: boolean;
    }>;
  }>;
}

interface CapacitorWindowShape {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      PlayBillingBridge?: PlayBillingBridgePlugin;
    };
  };
}

function getPlayBillingBridge(): PlayBillingBridgePlugin | null {
  if (typeof window === "undefined") return null;
  return (
    (window as unknown as CapacitorWindowShape).Capacitor?.Plugins
      ?.PlayBillingBridge ?? null
  );
}

/**
 * Comprueba si el plugin nativo Capacitor `PlayBillingBridge` está disponible (app Android).
 */
export function isNativePlayBillingAvailable(): boolean {
  return getPlayBillingBridge() !== null;
}

export function getActiveBillingProvider(): BillingProvider {
  return isNativePlayBillingAvailable() ? "google_play" : "none";
}

/**
 * Obtiene el precio localizado y oferta gratuita del SKU `nutrievolution_pro_monthly` en Google Play.
 */
export async function getNativePlayBillingProductDetails(): Promise<NativePlayBillingProductDetails> {
  const bridge = getPlayBillingBridge();
  if (!bridge?.getProductDetails) {
    return {
      available: false,
      productId: PLAY_SKU_MONTHLY,
      formattedPrice: "1,99 €/mes",
      hasFreeTrial: true,
    };
  }

  try {
    const res = await bridge.getProductDetails({ productId: PLAY_SKU_MONTHLY });
    return {
      available: Boolean(res?.available ?? true),
      productId: res?.productId || PLAY_SKU_MONTHLY,
      title: res?.title,
      description: res?.description,
      formattedPrice: res?.formattedPrice || "1,99 €/mes",
      hasFreeTrial: Boolean(res?.hasFreeTrial ?? true),
      freeTrialPeriod: res?.freeTrialPeriod,
    };
  } catch {
    return {
      available: false,
      productId: PLAY_SKU_MONTHLY,
      formattedPrice: "1,99 €/mes",
      hasFreeTrial: true,
    };
  }
}

async function syncPlayPurchaseWithBackend(payload: {
  productId: string;
  purchaseToken: string;
  orderId?: string;
  active: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchWithAuth("/api/billing/google-play", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        error:
          data.error ||
          "No se pudo sincronizar la suscripción de Google Play con tu cuenta.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de red al sincronizar la compra de Google Play.",
    };
  }
}

/**
 * Inicia la suscripción nativa `nutrievolution_pro_monthly` en Google Play Billing
 * y sincroniza el token con Supabase vía `POST /api/billing/google-play`.
 */
export async function startNativePlayBillingPurchase(): Promise<NativePlayPurchaseResult> {
  const bridge = getPlayBillingBridge();
  if (!bridge?.purchaseSubscription) {
    return {
      ok: false,
      error:
        "Las suscripciones PRO se gestionan desde la app Android de Nutrievolution en Google Play.",
    };
  }

  try {
    const result = await bridge.purchaseSubscription({
      productId: PLAY_SKU_MONTHLY,
    });

    if (result?.canceled) {
      return { ok: false, canceled: true };
    }

    if (!result?.ok || !result.purchaseToken) {
      return {
        ok: false,
        error:
          result?.error ||
          "No se pudo completar la suscripción en Google Play.",
      };
    }

    const syncRes = await syncPlayPurchaseWithBackend({
      productId: result.productId || PLAY_SKU_MONTHLY,
      purchaseToken: result.purchaseToken,
      orderId: result.orderId,
      active: true,
    });

    if (!syncRes.ok) {
      return {
        ok: false,
        productId: result.productId || PLAY_SKU_MONTHLY,
        purchaseToken: result.purchaseToken,
        orderId: result.orderId,
        error: syncRes.error,
      };
    }

    return {
      ok: true,
      active: true,
      productId: result.productId || PLAY_SKU_MONTHLY,
      purchaseToken: result.purchaseToken,
      orderId: result.orderId,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error al iniciar la compra en Google Play.",
    };
  }
}

/**
 * Consulta las compras activas nativas de Google Play y las sincroniza con Supabase.
 */
export async function restoreNativePlayBillingPurchases(): Promise<{
  ok: boolean;
  active: boolean;
  error?: string;
}> {
  const bridge = getPlayBillingBridge();
  if (!bridge?.restorePurchases) {
    return { ok: false, active: false };
  }

  try {
    const res = await bridge.restorePurchases();
    const list = Array.isArray(res?.purchases) ? res.purchases : [];
    const activePurchase = list.find(
      (p) =>
        p &&
        p.purchaseToken &&
        (p.active ?? true) &&
        (!p.productId ||
          p.productId === PLAY_SKU_MONTHLY ||
          p.productId === PLAY_SKU_YEARLY)
    );

    if (activePurchase?.purchaseToken) {
      const sync = await syncPlayPurchaseWithBackend({
        productId: activePurchase.productId || PLAY_SKU_MONTHLY,
        purchaseToken: activePurchase.purchaseToken,
        orderId: activePurchase.orderId,
        active: true,
      });
      return { ok: sync.ok, active: sync.ok, error: sync.error };
    }

    return { ok: true, active: false };
  } catch (err) {
    return {
      ok: false,
      active: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudieron restaurar las compras de Google Play.",
    };
  }
}

/**
 * Activa la prueba gratuita de 3 meses en servidor (RPC `activate_free_pro_trial`).
 */
export async function activateFreeProTrial(
  accessToken?: string
): Promise<{
  ok: boolean;
  active?: boolean;
  tier?: "pro" | "free";
  status?: "trialing" | "active" | "inactive";
  provider?: "manual";
  trialUsed?: boolean;
  trialExpired?: boolean;
  trialEndsAt?: string;
  alreadyActive?: boolean;
  cancelAtPeriodEnd?: boolean;
  error?: string;
}> {
  try {
    const res = await fetchWithAuth("/api/billing/trial", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      active?: boolean;
      tier?: "pro" | "free";
      status?: "trialing" | "active" | "inactive";
      provider?: "manual";
      trialUsed?: boolean;
      trialExpired?: boolean;
      trialEndsAt?: string;
      alreadyActive?: boolean;
      cancelAtPeriodEnd?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        active: false,
        trialUsed: data.trialUsed,
        trialExpired: data.trialExpired,
        trialEndsAt: data.trialEndsAt,
        error:
          data.error ||
          "No se pudo activar la prueba gratuita de 3 meses en este momento.",
      };
    }
    return {
      ok: true,
      active: true,
      tier: data.tier ?? "pro",
      status: data.status ?? "trialing",
      provider: "manual",
      trialUsed: true,
      trialExpired: false,
      trialEndsAt: data.trialEndsAt,
      alreadyActive: Boolean(data.alreadyActive),
      cancelAtPeriodEnd: Boolean(data.cancelAtPeriodEnd),
    };
  } catch {
    return {
      ok: false,
      active: false,
      error: "Error de conexión al activar los 3 meses gratis PRO.",
    };
  }
}

export async function cancelFreeProTrial(
  accessToken?: string
): Promise<{
  ok: boolean;
  active?: boolean;
  tier?: "free" | "pro";
  status?: "canceled" | "inactive" | "trialing";
  trialEndsAt?: string;
  cancelAtPeriodEnd?: boolean;
  error?: string;
}> {
  try {
    const res = await fetchWithAuth("/api/billing/trial", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      active?: boolean;
      tier?: "free" | "pro";
      status?: "canceled" | "inactive" | "trialing";
      trialEndsAt?: string;
      cancelAtPeriodEnd?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || "No se pudo dar de baja Nutrievolution PRO.",
      };
    }
    return {
      ok: true,
      active: false,
      tier: "free",
      status: "canceled",
      trialEndsAt: data.trialEndsAt,
      cancelAtPeriodEnd: true,
    };
  } catch {
    return {
      ok: false,
      error: "Error de conexión al cancelar la prueba gratuita.",
    };
  }
}

export function canUseAiAnalysis(
  plan: SubscriptionPlan,
  monthlyUsageCount: number
): boolean {
  if (
    plan.tier === "pro" &&
    (plan.status === "active" || plan.status === "trialing")
  ) {
    return true;
  }
  return monthlyUsageCount < plan.monthlyAiLimit;
}

export function getRemainingAiAnalyses(
  plan: SubscriptionPlan,
  monthlyUsageCount: number
): number {
  if (
    plan.tier === "pro" &&
    (plan.status === "active" || plan.status === "trialing")
  ) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.max(0, plan.monthlyAiLimit - monthlyUsageCount);
}
