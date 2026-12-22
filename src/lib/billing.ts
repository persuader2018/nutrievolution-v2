import type {
  BillingInterval,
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

/**
 * Desactivado por defecto hasta activar cobros reales en producción / Google Play.
 * Mientras sea `false`, la app usa únicamente la prueba gratuita de 3 meses sin tarjeta.
 */
export const ENABLE_REAL_PAYMENTS =
  process.env.NEXT_PUBLIC_ENABLE_REAL_PAYMENTS === "true";

/**
 * Desactivado por defecto hasta activar los productos de Google Play Billing en producción.
 */
export const ENABLE_GOOGLE_PLAY_BILLING =
  process.env.NEXT_PUBLIC_ENABLE_PLAY_BILLING === "true";

export const PRO_LAUNCH_OFFER_SUMMARY =
  "3 meses gratis sin tarjeta y después 1,99 €/mes. Cancelación gratuita en cualquier momento.";

export const DEFAULT_FREE_PLAN: SubscriptionPlan = {
  tier: "free",
  status: "inactive",
  provider: "none",
  monthlyAiLimit: FREE_MONTHLY_AI_LIMIT,
  priceMonthlyEur: PRO_MONTHLY_PRICE_EUR,
  priceYearlyEur: PRO_YEARLY_PRICE_EUR,
};

interface DigitalGoodsItemDetails {
  itemId: string;
  title: string;
  price: {
    currency: string;
    value: string;
  };
  description?: string;
}

interface DigitalGoodsPurchaseDetails {
  itemId: string;
  purchaseToken: string;
}

interface DigitalGoodsService {
  getDetails: (itemIds: string[]) => Promise<DigitalGoodsItemDetails[]>;
  listPurchases: () => Promise<DigitalGoodsPurchaseDetails[]>;
  consume?: (purchaseToken: string) => Promise<void>;
}

declare global {
  interface Window {
    getDigitalGoodsService?: (
      serviceProvider: string
    ) => Promise<DigitalGoodsService>;
  }
}

/**
 * Detecta si la app se está ejecutando dentro de una TWA de Android (Google Play).
 */
export function isTwaEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  const referrer = document.referrer || "";
  const isAndroidAppReferrer = referrer.startsWith("android-app://");
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches || false;
  return isAndroidAppReferrer || (isStandalone && hasDigitalGoodsApi());
}

/**
 * Comprueba si el navegador expone la Digital Goods API (Chrome en Android TWA).
 */
export function hasDigitalGoodsApi(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.getDigitalGoodsService === "function"
  );
}

/**
 * Determina el proveedor de facturación apropiado para el entorno actual.
 */
export function getActiveBillingProvider(): BillingProvider {
  if (
    ENABLE_GOOGLE_PLAY_BILLING &&
    isTwaEnvironment() &&
    hasDigitalGoodsApi()
  ) {
    return "google_play";
  }
  return "stripe";
}

/**
 * Obtiene el servicio Digital Goods de Google Play Billing si está disponible.
 */
export async function getPlayBillingService(): Promise<DigitalGoodsService | null> {
  if (!hasDigitalGoodsApi() || !window.getDigitalGoodsService) return null;
  try {
    return await window.getDigitalGoodsService(
      "https://play.google.com/billing"
    );
  } catch {
    return null;
  }
}

/**
 * Consulta los productos PRO configurados en Google Play Console.
 */
export async function getPlayBillingProducts(): Promise<
  DigitalGoodsItemDetails[]
> {
  const service = await getPlayBillingService();
  if (!service) return [];
  try {
    return await service.getDetails([PLAY_SKU_MONTHLY, PLAY_SKU_YEARLY]);
  } catch {
    return [];
  }
}

/**
 * Comprueba si el usuario tiene compras activas en Google Play Billing.
 */
export async function checkPlayBillingActiveSubscription(): Promise<boolean> {
  const service = await getPlayBillingService();
  if (!service) return false;
  try {
    const purchases = await service.listPurchases();
    return purchases.some(
      (p) => p.itemId === PLAY_SKU_MONTHLY || p.itemId === PLAY_SKU_YEARLY
    );
  } catch {
    return false;
  }
}

/**
 * Inicia el flujo de pago en Google Play (PaymentRequest API + Play Billing).
 */
export async function startPlayBillingPurchase(
  interval: BillingInterval
): Promise<{ ok: boolean; purchaseToken?: string; error?: string }> {
  if (typeof window === "undefined" || !("PaymentRequest" in window)) {
    return {
      ok: false,
      error: "Google Play Billing no está disponible en este dispositivo.",
    };
  }

  const sku = interval === "yearly" ? PLAY_SKU_YEARLY : PLAY_SKU_MONTHLY;

  try {
    const paymentMethods = [
      {
        supportedMethods: "https://play.google.com/billing",
        data: { sku },
      },
    ];
    const details = {
      total: {
        label:
          interval === "yearly"
            ? "Nutrievolution PRO (Anual)"
            : "Nutrievolution PRO (Mensual)",
        amount: {
          currency: "EUR",
          value:
            interval === "yearly"
              ? PRO_YEARLY_PRICE_EUR.toFixed(2)
              : PRO_MONTHLY_PRICE_EUR.toFixed(2),
        },
      },
    };

    const request = new PaymentRequest(paymentMethods, details);
    const response = await request.show();
    const token =
      (response.details as { purchaseToken?: string } | null)?.purchaseToken ||
      undefined;
    await response.complete("success");
    return { ok: true, purchaseToken: token };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo completar la compra en Google Play.",
    };
  }
}

/**
 * Inicia una sesión de Stripe Checkout en Web llamando al endpoint interno.
 */
export async function startStripeCheckout(
  interval: BillingInterval,
  customerEmail?: string,
  userId?: string
): Promise<{ url?: string; error?: string }> {
  try {
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        interval,
        plan: interval,
        customerEmail,
        email: customerEmail,
        userId,
      }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      return {
        error:
          data.error ||
          "No se pudo iniciar la pasarela de pago. Comprueba la configuración de Stripe.",
      };
    }
    return { url: data.url };
  } catch {
    return {
      error: "Error de conexión al iniciar el pago. Inténtalo de nuevo.",
    };
  }
}

/**
 * Abre el portal de gestión de suscripción de Stripe.
 */
export async function openStripeBillingPortal(
  customerId?: string,
  email?: string
): Promise<{ url?: string; error?: string }> {
  try {
    const res = await fetch("/api/billing/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, email }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      return {
        error: data.error || "No se pudo abrir el portal de facturación.",
      };
    }
    return { url: data.url };
  } catch {
    return {
      error: "Error de conexión al abrir el portal de suscripción.",
    };
  }
}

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

/**
 * Devuelve true si el plan actual permite realizar un análisis con IA.
 */
export function canUseAiAnalysis(
  plan: SubscriptionPlan,
  monthlyUsageCount: number
): boolean {
  if (plan.tier === "pro" && (plan.status === "active" || plan.status === "trialing")) {
    return true;
  }
  return monthlyUsageCount < plan.monthlyAiLimit;
}

/**
 * Devuelve el número de análisis restantes este mes (Infinity para PRO).
 */
export function getRemainingAiAnalyses(
  plan: SubscriptionPlan,
  monthlyUsageCount: number
): number {
  if (plan.tier === "pro" && (plan.status === "active" || plan.status === "trialing")) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.max(0, plan.monthlyAiLimit - monthlyUsageCount);
}
