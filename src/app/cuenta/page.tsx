"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  CreditCard,
  Download,
  ExternalLink,
  HardDrive,
  HeartPulse,
  History,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import LegalFooter from "@/components/LegalFooter";
import { useNutritionStore } from "@/lib/store";
import {
  exportNutritionForHealthConnect,
  isNativeHealthConnectAvailable,
  parseHealthConnectBodyImport,
} from "@/lib/healthConnect";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import {
  ENABLE_GOOGLE_PLAY_BILLING,
  FREE_MONTHLY_AI_LIMIT,
  activateFreeProTrial,
  cancelFreeProTrial,
  getActiveBillingProvider,
  openStripeBillingPortal,
  startPlayBillingPurchase,
  startStripeCheckout,
} from "@/lib/billing";
import { getSupabaseAccessToken } from "@/lib/cloudSync";
import { useIsNativeAndroidApp } from "@/lib/platform";

export default function CuentaPage() {
  return (
    <Suspense
      fallback={
        <AppShell activeTab="cuenta">
          <div className="mx-auto max-w-4xl py-12 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Cargando tu cuenta...</span>
          </div>
        </AppShell>
      }
    >
      <CuentaPageContent />
    </Suspense>
  );
}

function CuentaPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    hydrated,
    isCloudConnected,
    cloudUserEmail,
    cloudUserId,
    profile,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    updateProfile,
    updateSubscription,
    activateProSubscription,
    refreshSubscriptionStatus,
    refreshAiQuota,
    signOutAndResetSession,
    setDailyWeight,
    setDailyBodyFat,
    healthConnectConnected,
    connectHealthConnect,
    disconnectHealthConnect,
    syncBodyFromHealthConnect,
    cloudSyncStatus,
    lastCloudSyncAt,
    cloudDailyBackups,
    syncNowToCloud,
    restoreFromCloudBackup,
    exportBackupJson,
    importBackupJson,
  } = useNutritionStore();

  const supabaseReady = isSupabaseConfigured();

  // Auth form state
  const authSectionRef = useRef<HTMLElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Billing state
  const isNativeApp = useIsNativeAndroidApp();
  const billingProvider: "stripe" | "google_play" =
    hydrated && getActiveBillingProvider() === "google_play"
      ? "google_play"
      : "stripe";
  const [billingLoading, setBillingLoading] = useState(false);
  const [syncingPro, setSyncingPro] = useState(false);
  const [confirmCancelTrial, setConfirmCancelTrial] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(() =>
    searchParams.get("portal") === "returned"
      ? {
          type: "ok",
          text: "Has vuelto de gestionar tu suscripción. Estado actualizado.",
        }
      : null
  );
  const [checkoutBanner, setCheckoutBanner] = useState<{
    type: "success" | "cancelled" | "error";
    title: string;
    detail: string;
    testMode?: boolean;
  } | null>(() =>
    searchParams.get("checkout") === "cancelled"
      ? {
          type: "cancelled",
          title: "Pago cancelado",
          detail:
            "Has cancelado el proceso de suscripción. Puedes activar Nutrievolution PRO cuando quieras.",
        }
      : null
  );

  const verifiedSessionRef = useRef<string | null>(null);
  const autoSyncedEmailRef = useRef<string | null>(null);

  // Backup state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Cloud backup UI state
  const [cloudActionBusy, setCloudActionBusy] = useState(false);
  const [confirmRestoreKey, setConfirmRestoreKey] = useState<string | null>(null);
  const [cloudBackupMessage, setCloudBackupMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Health Connect state
  const healthFileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeHealthAvailable = hydrated && isNativeHealthConnectAvailable();
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthMessage, setHealthMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // 1. Verificar retorno de Stripe Checkout (?checkout=success&session_id=...) o del Portal (?portal=returned)
  useEffect(() => {
    const checkoutState = searchParams.get("checkout");
    const portalState = searchParams.get("portal");
    const sessionId = searchParams.get("session_id");

    if (portalState === "returned") {
      if (cloudUserEmail || cloudUserId) {
        void refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
      }
      router.replace("/cuenta", { scroll: false });
      return;
    }

    if (checkoutState === "cancelled") {
      router.replace("/cuenta", { scroll: false });
      return;
    }

    if (
      checkoutState === "success" &&
      sessionId &&
      verifiedSessionRef.current !== sessionId
    ) {
      verifiedSessionRef.current = sessionId;
      let active = true;

      async function verifyStripeSession() {
        setSyncingPro(true);
        try {
          const res = await fetch(
            `/api/stripe/verify-session?session_id=${encodeURIComponent(sessionId!)}`,
            { cache: "no-store" }
          );
          const data = (await res.json()) as {
            active?: boolean;
            tier?: string;
            status?: "active" | "trialing";
            customerId?: string;
            email?: string;
            testMode?: boolean;
            error?: string;
          };

          if (!active) return;

          if (res.ok && (data.active || data.tier === "pro")) {
            activateProSubscription({
              customerId: data.customerId,
              status: data.status === "trialing" ? "trialing" : "active",
            });
            if (data.email && !profile.email) {
              updateProfile({ email: data.email }, false);
            }
            setCheckoutBanner({
              type: "success",
              title: "¡Nutrievolution PRO activado!",
              detail:
                "Ya tienes análisis IA ilimitados, lector de etiquetas y Coach semanal desbloqueados en tu cuenta.",
              testMode: Boolean(data.testMode),
            });
          } else {
            setCheckoutBanner({
              type: "error",
              title: "No pudimos confirmar el pago todavía",
              detail:
                data.error ||
                "Si ya completaste el pago, pulsa «Sincronizar estado PRO» en unos segundos.",
            });
          }
        } catch {
          if (active) {
            setCheckoutBanner({
              type: "error",
              title: "Error al verificar la sesión de pago",
              detail:
                "Pulsa «Sincronizar estado PRO» para comprobar tu suscripción.",
            });
          }
        } finally {
          if (active) {
            setSyncingPro(false);
            router.replace("/cuenta", { scroll: false });
          }
        }
      }

      void verifyStripeSession();
      return () => {
        active = false;
      };
    }
  }, [searchParams, router, activateProSubscription, profile.email, updateProfile]);

  // 2. Sincronizar estado PRO automáticamente SOLO cuando hay sesión iniciada
  useEffect(() => {
    if (!hydrated || !cloudUserEmail) return;
    if (autoSyncedEmailRef.current === cloudUserEmail) return;
    autoSyncedEmailRef.current = cloudUserEmail;

    void refreshSubscriptionStatus(cloudUserEmail, cloudUserId ?? undefined);
  }, [hydrated, cloudUserEmail, cloudUserId, refreshSubscriptionStatus]);

  async function handleSyncProStatus() {
    if (!cloudUserEmail) {
      setBillingMessage({
        type: "error",
        text: "Inicia sesión con tu cuenta arriba para comprobar o sincronizar tu suscripción PRO.",
      });
      return;
    }
    setSyncingPro(true);
    setBillingMessage(null);
    try {
      const result = await refreshSubscriptionStatus(
        cloudUserEmail,
        cloudUserId ?? undefined
      );
      if (result?.active) {
        setBillingMessage({
          type: "ok",
          text: "¡Nutrievolution PRO confirmado y sincronizado en tu cuenta!",
        });
      } else {
        setBillingMessage({
          type: "ok",
          text: `Estado comprobado para ${cloudUserEmail}: no hay suscripción PRO activa.`,
        });
      }
    } catch {
      setBillingMessage({
        type: "error",
        text: "No se pudo sincronizar el estado PRO ahora mismo. Inténtalo de nuevo.",
      });
    } finally {
      setSyncingPro(false);
    }
  }

  function focusAuthForm() {
    authSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 250);
  }

  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isPro =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");
  const isFreeTrial =
    isPro &&
    subscription.provider === "manual" &&
    subscription.status === "trialing";
  const trialAlreadyUsed = Boolean(subscription.trialUsed);
  const trialEndLabel = subscription.trialEndsAt
    ? new Intl.DateTimeFormat("es-ES", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(subscription.trialEndsAt))
    : null;

  const totalDaysLogged = Object.keys(dailyLogs).length;

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthFeedback(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setAuthFeedback({
        type: "error",
        text: "La sincronización en la nube no está activada en este servidor. Tus datos siguen guardándose con seguridad en tu dispositivo.",
      });
      return;
    }

    if (!email.trim() || password.length < 6) {
      setAuthFeedback({
        type: "error",
        text: "Introduce un correo válido y una contraseña de al menos 6 caracteres.",
      });
      return;
    }

    setAuthLoading(true);
    try {
      if (authMode === "login") {
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setAuthFeedback({ type: "error", text: error.message });
        } else {
          const signedInEmail = data.user?.email || email.trim();
          const signedInId = data.user?.id;
          updateProfile({ email: signedInEmail });
          setPassword("");
          const subRes = await refreshSubscriptionStatus(
            signedInEmail,
            signedInId
          );
          await refreshAiQuota();
          setAuthFeedback({
            type: "ok",
            text: subRes?.active
              ? "Sesión iniciada correctamente. ¡Nutrievolution PRO detectado y activo!"
              : "Sesión iniciada correctamente. Tu cuenta ya está vinculada.",
          });
        }
      } else {
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setAuthFeedback({ type: "error", text: error.message });
        } else {
          setPassword("");
          setAuthFeedback({
            type: "ok",
            text: "Cuenta creada. Revisa tu bandeja de entrada para confirmar tu correo electrónico.",
          });
        }
      }
    } catch {
      setAuthFeedback({
        type: "error",
        text: "No se pudo conectar con el servicio de autenticación. Inténtalo de nuevo.",
      });
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    setAuthLoading(true);
    setAuthFeedback(null);
    setBillingMessage(null);
    setCheckoutBanner(null);
    autoSyncedEmailRef.current = null;
    try {
      await signOutAndResetSession();
      setAuthFeedback({
        type: "ok",
        text: "Has cerrado sesión. Tu suscripción PRO ya no está activa en este dispositivo y sigues en modo local gratis.",
      });
    } catch {
      setAuthFeedback({
        type: "error",
        text: "No se pudo cerrar la sesión. Inténtalo de nuevo.",
      });
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleStartUpgrade() {
    if (!cloudUserEmail) {
      focusAuthForm();
      setBillingMessage({
        type: "error",
        text: "Inicia sesión o crea tu cuenta gratis arriba antes de activar Nutrievolution PRO.",
      });
      return;
    }

    setBillingLoading(true);
    setBillingMessage(null);
    try {
      // Si esta cuenta aún no ha usado los 3 meses gratis sin tarjeta, activarlos en 1 clic
      if (!trialAlreadyUsed) {
        const token = await getSupabaseAccessToken();
        if (!token) {
          setBillingMessage({
            type: "error",
            text: "Vuelve a iniciar sesión para activar tus 3 meses gratis sin tarjeta.",
          });
          return;
        }
        const trialRes = await activateFreeProTrial(token);
        if (trialRes.ok) {
          activateProSubscription({
            status: "trialing",
            provider: "manual",
            trialUsed: true,
            trialEndsAt: trialRes.trialEndsAt,
            cancelAtPeriodEnd: false,
            email: cloudUserEmail ?? undefined,
            userId: cloudUserId ?? undefined,
          });
          void refreshAiQuota();
          setBillingMessage({
            type: "ok",
            text: "¡Listo! Ya tienes 3 meses gratis de Nutrievolution PRO a 0 € sin tarjeta.",
          });
          return;
        }
        if (trialRes.trialUsed) {
          updateSubscription({
            trialUsed: true,
            ...(trialRes.trialEndsAt ? { trialEndsAt: trialRes.trialEndsAt } : {}),
          });
        }
        setBillingMessage({
          type: "error",
          text:
            trialRes.error ||
            "No se pudo activar la prueba gratuita de 3 meses.",
        });
        return;
      }

      if (ENABLE_GOOGLE_PLAY_BILLING && billingProvider === "google_play") {
        const res = await startPlayBillingPurchase("monthly");
        if (res.ok) {
          updateSubscription({
            tier: "pro",
            status: "active",
            provider: "google_play",
            interval: "monthly",
          });
          setBillingMessage({
            type: "ok",
            text: "¡Gracias! Nutrievolution PRO se ha activado con Google Play.",
          });
        } else {
          setBillingMessage({
            type: "error",
            text: res.error || "No se completó la compra en Google Play.",
          });
        }
        return;
      }

      // Stripe Web: intenta primero /api/stripe/checkout y si no existe usa helper /api/billing/checkout
      let checkoutUrl: string | undefined;
      let checkoutError: string | undefined;

      try {
        const stripeRes = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            interval: "monthly",
            plan: "monthly",
            customerEmail: cloudUserEmail,
            email: cloudUserEmail,
            userId: cloudUserId ?? undefined,
          }),
        });
        if (stripeRes.status !== 404) {
          const data = (await stripeRes.json()) as {
            url?: string;
            error?: string;
          };
          if (stripeRes.ok && data.url) {
            checkoutUrl = data.url;
          } else {
            checkoutError = data.error;
          }
        }
      } catch {
        // Fallback a helper estándar
      }

      if (!checkoutUrl && !checkoutError) {
        const fallback = await startStripeCheckout(
          "monthly",
          cloudUserEmail,
          cloudUserId ?? undefined
        );
        checkoutUrl = fallback.url;
        checkoutError = fallback.error;
      }

      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        setBillingMessage({
          type: "error",
          text:
            checkoutError ||
            "La pasarela de pagos Stripe aún no está activada en este entorno.",
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleCancelTrial() {
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      const token = await getSupabaseAccessToken();
      if (!token) {
        setBillingMessage({
          type: "error",
          text: "Vuelve a iniciar sesión para gestionar tu prueba gratuita.",
        });
        return;
      }
      const res = await cancelFreeProTrial(token);
      if (res.ok) {
        updateSubscription({
          cancelAtPeriodEnd: true,
          ...(res.trialEndsAt ? { trialEndsAt: res.trialEndsAt } : {}),
        });
        setConfirmCancelTrial(false);
        setBillingMessage({
          type: "ok",
          text: trialEndLabel
            ? `Suscripción cancelada sin ningún cobro. Mantienes PRO gratis hasta el ${trialEndLabel}.`
            : "Suscripción cancelada sin ningún cobro. Mantienes PRO hasta el final de los 3 meses.",
        });
      } else {
        setBillingMessage({
          type: "error",
          text: res.error || "No se pudo cancelar la prueba gratuita.",
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleManageBilling() {
    if (isFreeTrial) {
      setConfirmCancelTrial((v) => !v);
      return;
    }

    setBillingLoading(true);
    setBillingMessage(null);
    try {
      let portalUrl: string | undefined;
      let portalError: string | undefined;

      try {
        const stripeRes = await fetch("/api/stripe/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerId: subscription.stripeCustomerId,
            email: cloudUserEmail ?? undefined,
          }),
        });
        if (stripeRes.status !== 404) {
          const data = (await stripeRes.json()) as {
            url?: string;
            error?: string;
          };
          if (stripeRes.ok && data.url) {
            portalUrl = data.url;
          } else {
            portalError = data.error;
          }
        }
      } catch {
        // Fallback
      }

      if (!portalUrl && !portalError) {
        const fallback = await openStripeBillingPortal(
          subscription.stripeCustomerId,
          cloudUserEmail ?? undefined
        );
        portalUrl = fallback.url;
        portalError = fallback.error;
      }

      if (portalUrl) {
        if (isNativeApp) {
          window.open(portalUrl, "_blank", "noopener,noreferrer");
          setBillingMessage({
            type: "ok",
            text: "Portal abierto en el navegador del teléfono. Cuando termines, vuelve a Nutrievolution y pulsa «Sincronizar estado PRO».",
          });
        } else {
          window.location.href = portalUrl;
        }
      } else {
        setBillingMessage({
          type: "error",
          text:
            portalError ||
            "El portal de suscripciones requiere una suscripción activa con Stripe.",
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  function handleExportBackup() {
    try {
      const json = exportBackupJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `nutrievolution-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMessage({
        type: "ok",
        text: "Copia de seguridad descargada correctamente en formato JSON.",
      });
    } catch {
      setBackupMessage({
        type: "error",
        text: "No se pudo generar el archivo de copia de seguridad.",
      });
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importBackupJson(text);
      if (result.ok) {
        setBackupMessage({
          type: "ok",
          text: "Copia de seguridad restaurada correctamente.",
        });
      } else {
        setBackupMessage({
          type: "error",
          text: result.error || "El archivo no es una copia válida.",
        });
      }
    } catch {
      setBackupMessage({
        type: "error",
        text: "Error al leer el archivo seleccionado.",
      });
    } finally {
      e.target.value = "";
    }
  }

  async function handleCloudSaveNow() {
    setCloudActionBusy(true);
    setCloudBackupMessage(null);
    try {
      const res = await syncNowToCloud();
      if (res && typeof res === "object" && "ok" in res) {
        setCloudBackupMessage({
          type: res.ok ? "ok" : "error",
          text:
            ("message" in res && typeof res.message === "string" && res.message) ||
            (res.ok
              ? "Copia guardada en la nube correctamente."
              : "No se pudo guardar la copia en la nube."),
        });
      } else {
        setCloudBackupMessage({
          type: "ok",
          text: "Copia guardada en la nube correctamente.",
        });
      }
    } catch {
      setCloudBackupMessage({
        type: "error",
        text: "Error al guardar la copia en la nube. Inténtalo de nuevo.",
      });
    } finally {
      setCloudActionBusy(false);
    }
  }

  async function handleCloudRestore(backupKey: string) {
    setCloudActionBusy(true);
    setCloudBackupMessage(null);
    setConfirmRestoreKey(null);
    try {
      const res = await restoreFromCloudBackup(backupKey);
      if (res && typeof res === "object" && "ok" in res) {
        setCloudBackupMessage({
          type: res.ok ? "ok" : "error",
          text:
            ("message" in res && typeof res.message === "string" && res.message) ||
            (res.ok
              ? `Copia del ${backupKey} restaurada correctamente.`
              : "No se pudo restaurar esa copia."),
        });
      } else {
        setCloudBackupMessage({
          type: "ok",
          text: `Copia del ${backupKey} restaurada correctamente.`,
        });
      }
    } catch {
      setCloudBackupMessage({
        type: "error",
        text: "Error al restaurar la copia desde la nube.",
      });
    } finally {
      setCloudActionBusy(false);
    }
  }

  function formatSyncTimestamp(iso: string | null | undefined): string {
    if (!iso) return "Aún sin sincronizar";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dt);
  }

  async function handleConnectHealthConnect() {
    setHealthBusy(true);
    setHealthMessage(null);
    try {
      const res = await connectHealthConnect();
      if (res && typeof res === "object" && "ok" in res) {
        setHealthMessage({
          type: res.ok ? "ok" : "error",
          text:
            res.message ||
            (res.ok
              ? "Google Health Connect conectado. Sincronización automática activa."
              : "No se concedieron los permisos de Google Health Connect."),
        });
      } else {
        setHealthMessage({
          type: "ok",
          text: "Google Health Connect conectado. Sincronización automática activa.",
        });
      }
    } catch {
      setHealthMessage({
        type: "error",
        text: "No se pudo conectar con Google Health Connect.",
      });
    } finally {
      setHealthBusy(false);
    }
  }

  async function handleSyncBodyNow() {
    setHealthBusy(true);
    setHealthMessage(null);
    try {
      const res = await syncBodyFromHealthConnect();
      if (res && typeof res === "object" && "ok" in res) {
        setHealthMessage({
          type: res.ok ? "ok" : "error",
          text:
            res.message ||
            (res.ok
              ? "Peso y % grasa sincronizados desde Google Health Connect."
              : "No se encontraron nuevos registros en Google Health Connect."),
        });
      } else {
        setHealthMessage({
          type: "ok",
          text: "Sincronización de peso y % grasa completada.",
        });
      }
    } catch {
      setHealthMessage({
        type: "error",
        text: "Error al sincronizar peso y % grasa desde Google Health Connect.",
      });
    } finally {
      setHealthBusy(false);
    }
  }

  function handleDisconnectHealthConnect() {
    disconnectHealthConnect();
    setHealthMessage({
      type: "ok",
      text: "Sincronización automática con Google Health Connect desconectada.",
    });
  }

  function handleExportHealthConnectJson() {
    const res = exportNutritionForHealthConnect(dailyLogs);
    setHealthMessage({
      type: "ok",
      text: `Exportados ${res.count} registros nutricionales en formato compatible con Google Health Connect (${res.filename}).`,
    });
  }

  async function handleImportHealthConnectFile(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setHealthMessage(null);
    try {
      const text = await file.text();
      const metrics = parseHealthConnectBodyImport(text);
      if (metrics.length === 0) {
        setHealthMessage({
          type: "error",
          text: "No se encontraron registros válidos de peso o % grasa en el archivo CSV/JSON.",
        });
        return;
      }
      let appliedWeights = 0;
      let appliedFat = 0;
      for (const m of metrics) {
        if (typeof m.weightKg === "number") {
          setDailyWeight(m.weightKg, m.date);
          appliedWeights += 1;
        }
        const fat = m.bodyFatPct ?? m.bodyFatPercent;
        if (typeof fat === "number" && fat > 0) {
          setDailyBodyFat(fat, m.date);
          appliedFat += 1;
        }
      }
      setHealthMessage({
        type: "ok",
        text: `Importados ${metrics.length} registros corporales (${appliedWeights} pesos y ${appliedFat} % grasa añadidos a tu Evolución).`,
      });
    } catch {
      setHealthMessage({
        type: "error",
        text: "No se pudo leer el archivo seleccionado.",
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <AppShell activeTab="cuenta">
      <div className="mx-auto max-w-4xl space-y-6 pb-8">
        {/* Cabecera */}
        <header className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
            Cuenta y suscripción
          </h1>
          <p className="text-sm sm:text-base text-on-surface-variant">
            Gestiona tu privacidad local, sincronización opcional en la nube,
            plan PRO y copias de seguridad.
          </p>
        </header>

        {/* Banner de confirmación tras volver de Stripe */}
        {checkoutBanner && (
          <div
            role="status"
            className={`rounded-3xl p-5 border shadow-botanical flex items-start gap-3.5 animate-fade-up ${
              checkoutBanner.type === "success"
                ? "bg-primary-soft border-primary/30 text-on-primary-soft"
                : checkoutBanner.type === "cancelled"
                  ? "bg-surface-lowest border-outline-variant text-on-surface"
                  : "bg-error-container border-error/25 text-on-error-container"
            }`}
          >
            <CheckCircle2
              className={`h-6 w-6 shrink-0 mt-0.5 ${
                checkoutBanner.type === "success"
                  ? "text-primary"
                  : checkoutBanner.type === "cancelled"
                    ? "text-on-surface-variant"
                    : "text-error"
              }`}
              aria-hidden="true"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-lg font-bold">
                  {checkoutBanner.title}
                </p>
                {checkoutBanner.testMode && (
                  <span className="rounded-full bg-accent-container px-2.5 py-0.5 text-xs font-bold text-on-accent-container">
                    Modo prueba Stripe
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed">{checkoutBanner.detail}</p>
            </div>
          </div>
        )}

        {/* Estado de almacenamiento / Cuenta */}
        <section
          ref={authSectionRef}
          className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  isCloudConnected
                    ? "bg-primary-soft text-primary"
                    : "bg-surface-container text-secondary"
                }`}
              >
                {isCloudConnected ? (
                  <Cloud className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <HardDrive className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    {isCloudConnected
                      ? "Cuenta conectada en la nube"
                      : "Modo local activo (sin necesidad de cuenta)"}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isCloudConnected
                        ? "bg-primary-soft text-on-primary-soft"
                        : "bg-secondary-container/70 text-on-secondary-container"
                    }`}
                  >
                    {isCloudConnected ? "Sincronizado" : "Privacidad local"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {isCloudConnected
                    ? `Sesión iniciada como ${cloudUserEmail}. Tus datos se guardan en este dispositivo y pueden sincronizarse con tu cuenta.`
                    : "Todos tus registros de comidas, peso, agua y fotos corporales se guardan exclusivamente en este dispositivo. No necesitas registrarte para usar Nutrievolution."}
                </p>
              </div>
            </div>

            {isCloudConnected && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authLoading}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Cerrar sesión
              </button>
            )}
          </div>

          {/* Formulario Supabase Auth si está configurado y no hay sesión */}
          {!isCloudConnected && supabaseReady && (
            <div className="mt-5 border-t border-outline-variant/60 pt-5">
              <div className="mb-4 inline-flex rounded-xl bg-surface-low p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthFeedback(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    authMode === "login"
                      ? "bg-surface-lowest text-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthFeedback(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    authMode === "register"
                      ? "bg-surface-lowest text-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Crear cuenta gratuita
                </button>
              </div>

              <form
                onSubmit={handleAuthSubmit}
                className="grid gap-3 sm:grid-cols-2"
              >
                <div>
                  <label
                    htmlFor="cuenta-email"
                    className="mb-1 block text-xs font-semibold text-on-surface-variant"
                  >
                    Correo electrónico
                  </label>
                  <input
                    ref={emailInputRef}
                    id="cuenta-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.es"
                    className="w-full rounded-xl border border-outline-variant bg-surface-low/50 px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-primary focus:bg-surface-lowest"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cuenta-password"
                    className="mb-1 block text-xs font-semibold text-on-surface-variant"
                  >
                    Contraseña
                  </label>
                  <input
                    id="cuenta-password"
                    type="password"
                    autoComplete={
                      authMode === "login" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-xl border border-outline-variant bg-surface-low/50 px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-primary focus:bg-surface-lowest"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50"
                  >
                    {authMode === "login" ? (
                      <>
                        <LogIn className="h-4 w-4" aria-hidden="true" />
                        Entrar con mi cuenta
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        Crear cuenta
                      </>
                    )}
                  </button>
                  <span className="text-xs text-outline">
                    Opcional · Puedes seguir usando el modo local sin registro.
                  </span>
                </div>
              </form>
            </div>
          )}

          {/* Aviso si Supabase no está configurado */}
          {!supabaseReady && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-low p-3.5 text-sm text-on-surface-variant">
              <CloudOff
                className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p>
                La sincronización en la nube es opcional y no está activada
                todavía en este despliegue. Todas las funciones del diario,
                gráficas e IA funcionan en modo local privado.
              </p>
            </div>
          )}

          {authFeedback && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs font-medium ${
                authFeedback.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {authFeedback.text}
            </div>
          )}
        </section>

        {/* Suscripción: Gratis vs Nutrievolution PRO */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    {isPro ? "Nutrievolution PRO Activo" : "Plan Gratis actual"}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isPro
                        ? "bg-primary text-on-primary"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {isPro
                      ? "PRO Activo · IA ilimitada"
                      : `${
                          hydrated
                            ? Math.min(aiUsage.count, FREE_MONTHLY_AI_LIMIT)
                            : 0
                        } / ${FREE_MONTHLY_AI_LIMIT} análisis IA este mes`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {isPro
                    ? isFreeTrial
                      ? subscription.cancelAtPeriodEnd
                        ? `Prueba gratuita cancelada sin cobros. Mantienes acceso PRO hasta el ${trialEndLabel ?? "día 90"}.`
                        : `Estás disfrutando de tus 3 meses gratis a 0 € sin tarjeta (hasta el ${trialEndLabel ?? "día 90"}).`
                      : "Tienes análisis IA ilimitados, lector de etiquetas nutricionales y Coach Semanal IA desbloqueados."
                    : trialAlreadyUsed
                      ? `Te quedan ${
                          hydrated && Number.isFinite(remainingAiAnalyses)
                            ? remainingAiAnalyses
                            : FREE_MONTHLY_AI_LIMIT
                        } análisis con IA gratuitos este mes. Continúa en PRO por 2,99 €/mes.`
                      : `Te quedan ${
                          hydrated && Number.isFinite(remainingAiAnalyses)
                            ? remainingAiAnalyses
                            : FREE_MONTHLY_AI_LIMIT
                        } análisis con IA gratuitos este mes. Activa 3 meses gratis (0 € sin tarjeta) para desbloquear todo sin límites.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncProStatus}
                disabled={syncingPro}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-3.5 py-2 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 text-primary ${syncingPro ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {syncingPro ? "Sincronizando..." : "Sincronizar estado PRO"}
              </button>

              {isPro && (isFreeTrial || billingProvider === "stripe") && (
                <button
                  type="button"
                  onClick={handleManageBilling}
                  disabled={billingLoading}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Gestionar o cancelar suscripción
                </button>
              )}
            </div>
          </div>

          {isFreeTrial && confirmCancelTrial && !subscription.cancelAtPeriodEnd && (
            <div className="mt-4 rounded-2xl border border-outline-variant bg-surface-low p-4 space-y-3 text-xs sm:text-sm text-on-surface">
              <p>
                Tu prueba gratuita de 3 meses (0 €, sin tarjeta) finaliza el{" "}
                <strong>{trialEndLabel ?? "día 90"}</strong>. Si cancelas ahora,
                no se te cobrará nada y mantendrás todas las funciones PRO hasta
                esa fecha; después volverás automáticamente al plan Gratis.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelTrial}
                  disabled={billingLoading}
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-error px-4 py-2 text-xs sm:text-sm font-semibold text-on-error cursor-pointer disabled:opacity-60"
                >
                  Confirmar cancelación
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancelTrial(false)}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-outline-variant bg-surface-lowest px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface cursor-pointer"
                >
                  Volver
                </button>
              </div>
            </div>
          )}

          {isPro && (
            <div className="mt-4 rounded-2xl bg-primary-soft/60 border border-primary/20 p-4 grid gap-2 sm:grid-cols-3 text-xs sm:text-sm text-on-primary-soft">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Análisis IA ilimitados
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Coach semanal IA activo
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Todas las funciones PRO
              </div>
            </div>
          )}

          {!isPro && (
            <div className="mt-5 rounded-2xl border border-primary/25 bg-gradient-to-br from-[#002D1E] via-[#00442D] to-[#00573A] p-5 sm:p-6 text-white shadow-botanical">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                    {trialAlreadyUsed
                      ? "Plan mensual PRO"
                      : "Oferta de lanzamiento · 3 meses gratis sin tarjeta"}
                  </span>
                  <p className="font-display text-2xl font-semibold text-white">
                    Nutrievolution{" "}
                    <span className="italic text-[#FDE68A]">PRO</span>
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#ECF7F1]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Análisis de platos por foto y texto natural sin límites
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Lector automático de etiquetas y comparador corporal IA
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Coach Semanal IA y tarjetas listas para compartir
                    </li>
                  </ul>
                </div>

                <div className="flex flex-col gap-3 sm:min-w-[260px] rounded-2xl bg-white/10 border border-white/15 p-4">
                  {!trialAlreadyUsed ? (
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-4xl font-bold text-[#FDE68A] tabular-nums">
                          0 €
                        </span>
                        <span className="text-sm font-semibold text-white">
                          / 3 meses
                        </span>
                        <span className="text-xs font-mono text-[#C8E7D4] line-through tabular-nums">
                          2,99 €
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#E2F2E9]">
                        <strong>Sin tarjeta</strong> los 3 primeros meses. Solo al
                        terminar te pedirá tarjeta para seguir por{" "}
                        <strong>2,99 €/mes</strong>.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-4xl font-bold text-[#FDE68A] tabular-nums">
                          2,99 €
                        </span>
                        <span className="text-sm font-semibold text-white">
                          / mes
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#E2F2E9]">
                        Ya disfrutaste de los 3 meses gratis en esta cuenta. Añade
                        tu método de pago para seguir en PRO.
                      </p>
                    </div>
                  )}

                  {!cloudUserEmail ? (
                    <div className="space-y-2.5">
                      <p className="rounded-xl bg-white/10 border border-[#FDE68A]/35 px-3 py-2 text-xs sm:text-sm font-medium text-[#FEF3C7]">
                        Inicia sesión o crea tu cuenta gratis arriba para
                        activar Nutrievolution PRO.
                      </p>
                      <button
                        type="button"
                        onClick={focusAuthForm}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm sm:text-base font-bold text-[#002D1E] shadow-md transition hover:brightness-105 cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" aria-hidden="true" />
                        Iniciar sesión o crear cuenta
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleStartUpgrade}
                        disabled={billingLoading}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm sm:text-base font-bold text-[#002D1E] shadow-md transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        {billingLoading
                          ? "Conectando..."
                          : !trialAlreadyUsed
                            ? "Activar 3 meses gratis (0 €)"
                            : billingProvider === "google_play"
                              ? "Suscribirme con Google Play"
                              : "Añadir tarjeta y continuar (2,99 €/mes)"}
                      </button>
                      <p className="text-center text-xs font-medium text-[#E2F2E9]">
                        {!trialAlreadyUsed
                          ? "Sin tarjeta ni cobros durante 90 días. Cancela cuando quieras."
                          : "Cancelación gratuita en cualquier momento, sin permanencia."}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {billingMessage && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs font-medium ${
                billingMessage.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {billingMessage.text}
            </div>
          )}
        </section>

        {/* Google Health Connect (Android) */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Google Health Connect (Android)
                  </h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      nativeHealthAvailable && healthConnectConnected
                        ? "bg-primary text-on-primary"
                        : nativeHealthAvailable
                          ? "bg-primary-soft text-on-primary-soft"
                          : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {nativeHealthAvailable && healthConnectConnected
                      ? "Conectado · Sincronización automática activa"
                      : nativeHealthAvailable
                        ? "Listo para conectar en Android"
                        : "Importación y exportación listas"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant leading-relaxed">
                  {nativeHealthAvailable && healthConnectConnected
                    ? "Tus comidas y tu agua suben automáticamente a Google Health Connect, y tu peso y % de grasa corporal bajan solos desde tus apps o báscula."
                    : nativeHealthAvailable
                      ? "Conecta Nutrievolution con Google Health Connect para enviar tus calorías, macros e hidratación y recibir tu peso y % grasa automáticamente."
                      : "La sincronización automática en segundo plano requiere la app Android con el puente nativo de Google Health Connect. Desde el navegador ya puedes importar peso y % grasa desde archivos CSV/JSON de Health Connect o tu báscula y exportar tus comidas en formato compatible."}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {nativeHealthAvailable ? (
              healthConnectConnected ? (
                <>
                  <button
                    type="button"
                    disabled={healthBusy}
                    onClick={handleSyncBodyNow}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${healthBusy ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    Sincronizar peso y grasa ahora
                  </button>
                  <button
                    type="button"
                    disabled={healthBusy}
                    onClick={handleDisconnectHealthConnect}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50 cursor-pointer"
                  >
                    Desconectar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={healthBusy}
                  onClick={handleConnectHealthConnect}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {healthBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Activity className="h-4 w-4" aria-hidden="true" />
                  )}
                  Conectar con Google Health Connect
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => healthFileInputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-primary transition hover:bg-primary-container cursor-pointer"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Importar peso / grasa (CSV o JSON)
                </button>

                <button
                  type="button"
                  onClick={handleExportHealthConnectJson}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container cursor-pointer"
                >
                  <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                  Exportar nutrición (Health Connect JSON)
                </button>
              </>
            )}

            <input
              ref={healthFileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleImportHealthConnectFile}
              className="hidden"
            />
          </div>

          {healthMessage && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium ${
                healthMessage.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {healthMessage.text}
            </div>
          )}
        </section>

        {/* Copia de seguridad automática en la nube */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Cloud className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    Copia de seguridad automática en la nube
                  </h2>
                  {cloudUserEmail ? (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        cloudSyncStatus === "syncing"
                          ? "bg-accent-container text-on-accent-container"
                          : cloudSyncStatus === "error"
                            ? "bg-error-container text-on-error-container"
                            : "bg-primary-soft text-on-primary-soft"
                      }`}
                    >
                      {cloudSyncStatus === "syncing"
                        ? "Guardando..."
                        : cloudSyncStatus === "error"
                          ? "Pendiente de sincronizar"
                          : "Sincronizado"}
                    </span>
                  ) : (
                    <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant">
                      Inicia sesión para activar
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-on-surface-variant leading-relaxed">
                  Tus comidas, peso, metas, favoritos y alimentos propios se
                  guardan automáticamente cada día. Con PRO también se respaldan
                  tus fotos de progreso en la nube.
                </p>
              </div>
            </div>
          </div>

          {!cloudUserEmail ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-low p-4">
              <p className="text-sm text-on-surface-variant">
                Inicia sesión o crea tu cuenta gratis arriba para guardar tus
                datos automáticamente en la nube y recuperarlos en cualquier
                dispositivo.
              </p>
              <button
                type="button"
                onClick={focusAuthForm}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-on-primary hover:bg-primary-container transition cursor-pointer"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Iniciar sesión
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-low p-3.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-on-surface-variant">
                  <Clock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    Última sincronización:{" "}
                    <strong className="text-on-surface">
                      {formatSyncTimestamp(lastCloudSyncAt)}
                    </strong>
                  </span>
                </div>

                <button
                  type="button"
                  disabled={cloudActionBusy || cloudSyncStatus === "syncing"}
                  onClick={handleCloudSaveNow}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {cloudActionBusy || cloudSyncStatus === "syncing" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Guardar copia ahora
                </button>
              </div>

              {/* Listado de copias diarias automáticas (últimos 7 días) */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  <History className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Copias diarias automáticas (últimos 7 días)</span>
                </div>

                {cloudDailyBackups.length === 0 ? (
                  <p className="rounded-xl bg-surface-low/60 px-4 py-3 text-xs sm:text-sm text-on-surface-variant">
                    Tu primera copia diaria aparecerá aquí en cuanto guardes tus
                    datos o pulses «Guardar copia ahora».
                  </p>
                ) : (
                  <ul className="divide-y divide-outline-variant/50 rounded-2xl border border-outline-variant/60 bg-surface-low/50 overflow-hidden">
                    {cloudDailyBackups.map((item) => {
                      const isConfirming = confirmRestoreKey === item.backupKey;
                      return (
                        <li
                          key={item.backupKey}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                        >
                          <div>
                            <span className="font-mono font-semibold text-on-surface">
                              {item.backupKey}
                            </span>
                            <span className="ml-2 text-xs text-on-surface-variant">
                              Actualizada {formatSyncTimestamp(item.updatedAt)}
                            </span>
                          </div>

                          {isConfirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={cloudActionBusy}
                                onClick={() => handleCloudRestore(item.backupKey)}
                                className="min-h-[36px] rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-on-primary cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreKey(null)}
                                className="min-h-[36px] rounded-lg border border-outline-variant bg-surface-lowest px-2.5 py-1 text-xs font-semibold text-on-surface cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={cloudActionBusy}
                              onClick={() => setConfirmRestoreKey(item.backupKey)}
                              className="min-h-[36px] rounded-lg border border-outline-variant bg-surface-lowest px-3 py-1 text-xs font-semibold text-primary hover:bg-primary-soft transition cursor-pointer"
                            >
                              Restaurar
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {cloudBackupMessage && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium ${
                cloudBackupMessage.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {cloudBackupMessage.text}
            </div>
          )}
        </section>

        {/* Copia de seguridad y Restauración local (JSON) */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <h2 className="font-display text-lg font-bold text-on-surface">
            Copia de seguridad y restauración
          </h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Exporta todo tu historial en un archivo JSON o restaura una copia
            anterior cuando cambies de dispositivo.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-surface-low p-3.5 text-center">
            <div>
              <p className="font-mono text-lg font-bold tabular-nums text-on-surface">
                {hydrated ? totalDaysLogged : 0}
              </p>
              <p className="text-[11px] text-on-surface-variant">
                Días registrados
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold tabular-nums text-on-surface">
                {hydrated ? progressPhotos.length : 0}
              </p>
              <p className="text-[11px] text-on-surface-variant">
                Fotos progreso
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold tabular-nums text-on-surface">
                {hydrated ? savedRecipes.length : 0}
              </p>
              <p className="text-[11px] text-on-surface-variant">
                Recetas guardadas
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Descargar copia JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2.5 text-xs font-semibold text-on-surface transition hover:bg-surface-container"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Restaurar desde JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {backupMessage && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs font-medium ${
                backupMessage.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {backupMessage.text}
            </div>
          )}
        </section>

        {/* Zona de privacidad y baja de cuenta */}
        <section className="rounded-3xl border border-tertiary/25 bg-tertiary-container/45 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-base font-bold text-on-tertiary-container">
                  Baja de cuenta y eliminación total de datos
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-on-tertiary-container/85">
                  Puedes eliminar de forma inmediata y permanente tu cuenta, tus
                  registros nutricionales y tus fotografías de progreso en
                  cualquier momento.
                </p>
              </div>
            </div>
            <Link
              href="/legal/baja-cuenta"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-tertiary px-4 py-2.5 text-xs font-semibold text-on-tertiary transition hover:opacity-90"
            >
              Ir a Baja de Cuenta
            </Link>
          </div>
        </section>

        <LegalFooter compact className="rounded-3xl border border-outline-variant/60" />
      </div>
    </AppShell>
  );
}
