"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  HeartPulse,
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
  ENABLE_REAL_PAYMENTS,
  FREE_MONTHLY_AI_LIMIT,
  activateFreeProTrial,
  cancelFreeProTrial,
  startStripeCheckout,
} from "@/lib/billing";

function computeDaysLeft(iso?: string): number | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}

function formatDateEs(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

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
  const {
    hydrated,
    authHydrated,
    isCloudConnected,
    cloudUserEmail,
    cloudUserId,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    dailyLogs,
    updateProfile,
    activateProSubscription,
    refreshSubscriptionStatus,
    refreshAiQuota,
    signOutAndResetSession,
    setDailyWeight,
    healthConnectConnected,
    connectHealthConnect,
    disconnectHealthConnect,
    syncBodyFromHealthConnect,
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

  // Plan PRO state
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const autoSyncedEmailRef = useRef<string | null>(null);

  // Health Connect state
  const healthFileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeHealthAvailable = hydrated && isNativeHealthConnectAvailable();
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthMessage, setHealthMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isPro =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const trialExpired = isLoggedIn && !isPro && Boolean(subscription.trialUsed);
  const trialEndLabel = formatDateEs(subscription.trialEndsAt);
  const trialDaysLeft = computeDaysLeft(subscription.trialEndsAt);

  // Sincronizar estado PRO al entrar con sesión iniciada
  useEffect(() => {
    if (!authReady || !cloudUserEmail) return;
    if (autoSyncedEmailRef.current === cloudUserEmail) return;
    autoSyncedEmailRef.current = cloudUserEmail;

    void refreshSubscriptionStatus(cloudUserEmail, cloudUserId ?? undefined);
  }, [authReady, cloudUserEmail, cloudUserId, refreshSubscriptionStatus]);

  function focusAuthForm() {
    authSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 250);
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthFeedback(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setAuthFeedback({
        type: "error",
        text: "La sincronización en la nube no está activada en este servidor. Tus datos siguen guardándose en este dispositivo.",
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
              ? "Sesión iniciada correctamente. ¡Nutrievolution PRO activo!"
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
            text: "Cuenta creada. Revisa tu correo electrónico para confirmarla e iniciar sesión.",
          });
        }
      }
    } catch {
      setAuthFeedback({
        type: "error",
        text: "No se pudo conectar con el servicio de acceso. Inténtalo de nuevo.",
      });
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    setAuthLoading(true);
    setAuthFeedback(null);
    setBillingMessage(null);
    autoSyncedEmailRef.current = null;
    try {
      await signOutAndResetSession();
      setAuthFeedback({
        type: "ok",
        text: "Has cerrado sesión correctamente.",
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

  async function handleActivateFreeTrial() {
    if (!isLoggedIn) {
      focusAuthForm();
      return;
    }
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      const res = await activateFreeProTrial();
      if (res.ok) {
        activateProSubscription({
          status: res.status === "active" ? "active" : "trialing",
          email: cloudUserEmail ?? undefined,
          userId: cloudUserId ?? undefined,
        });
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        await refreshAiQuota();
        setBillingMessage({
          type: "ok",
          text: "¡Nutrievolution PRO activado! Disfrutas de 3 meses gratis sin tarjeta.",
        });
      } else {
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        setBillingMessage({
          type: "error",
          text:
            res.error ||
            "No se pudo activar la prueba gratuita en este momento.",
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
      const res = await cancelFreeProTrial();
      if (res.ok) {
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        await refreshAiQuota();
        setBillingMessage({
          type: "ok",
          text: "Has dado de baja Nutrievolution PRO. Tu cuenta ha vuelto al plan Gratis (5 análisis IA/mes).",
        });
      } else {
        setBillingMessage({
          type: "error",
          text: res.error || "No se pudo dar de baja el plan PRO.",
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleContinuePaidPro() {
    if (!cloudUserEmail || !ENABLE_REAL_PAYMENTS) return;
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      const res = await startStripeCheckout(
        "monthly",
        cloudUserEmail,
        cloudUserId ?? undefined
      );
      if (res.url) {
        window.location.href = res.url;
        return;
      }
      setBillingMessage({
        type: "error",
        text: res.error || "No se pudo iniciar la pasarela de pago.",
      });
    } finally {
      setBillingLoading(false);
    }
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
          text: "Google Health Connect conectado.",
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
        text: "Error al sincronizar peso y % grasa.",
      });
    } finally {
      setHealthBusy(false);
    }
  }

  function handleDisconnectHealthConnect() {
    disconnectHealthConnect();
    setHealthMessage({
      type: "ok",
      text: "Sincronización con Google Health Connect desconectada.",
    });
  }

  function handleExportHealthConnectJson() {
    const res = exportNutritionForHealthConnect(dailyLogs);
    setHealthMessage({
      type: "ok",
      text: `Exportados ${res.count} registros nutricionales (${res.filename}).`,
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
      for (const m of metrics) {
        if (typeof m.weightKg === "number") {
          setDailyWeight(m.weightKg, m.date);
          appliedWeights += 1;
        }
      }
      setHealthMessage({
        type: "ok",
        text: `Importados ${metrics.length} registros corporales (${appliedWeights} pesos añadidos a Evolución).`,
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
            Tu cuenta
          </h1>
          <p className="text-sm sm:text-base text-on-surface-variant">
            Acceso a tu perfil, plan Nutrievolution PRO y conexión con Google
            Health Connect.
          </p>
        </header>

        {/* BLOQUE 1 — Tu cuenta */}
        <section
          ref={authSectionRef}
          className="overflow-hidden rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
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
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-on-surface break-all leading-snug">
                    {isCloudConnected
                      ? cloudUserEmail
                      : "Iniciar sesión o crear cuenta"}
                  </h2>
                  {isCloudConnected && (
                    <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-on-primary-soft">
                      Conectada
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-on-surface-variant break-words">
                  {isCloudConnected
                    ? "Tus datos se guardan y recuperan solos en la nube. Tus fotos corporales se quedan únicamente en este dispositivo."
                    : "Crea una cuenta gratis en 10 segundos para usar la IA, guardar tus datos en la nube y activar 3 meses PRO gratis."}
                </p>
              </div>
            </div>

            {isCloudConnected && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authLoading}
                className="inline-flex min-h-[42px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Cerrar sesión
              </button>
            )}
          </div>

          {!isCloudConnected && supabaseReady && (
            <div className="mt-5 border-t border-outline-variant/60 pt-5">
              <div className="mb-4 inline-flex rounded-xl bg-surface-low p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthFeedback(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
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
                  className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    authMode === "register"
                      ? "bg-surface-lowest text-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Crear cuenta gratis
                </button>
              </div>

              <form
                onSubmit={handleAuthSubmit}
                className="grid gap-3 sm:grid-cols-2"
              >
                <div>
                  <label
                    htmlFor="cuenta-email"
                    className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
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
                    className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 text-base text-on-surface outline-none transition focus:border-primary"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cuenta-password"
                    className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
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
                    className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 text-base text-on-surface outline-none transition focus:border-primary"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    {authMode === "login" ? (
                      <>
                        <LogIn className="h-4 w-4" aria-hidden="true" />
                        Entrar con mi cuenta
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        Crear cuenta gratis
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {!supabaseReady && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-low p-3.5 text-sm text-on-surface-variant">
              <CloudOff
                className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p>
                La sincronización en la nube no está activada en este despliegue.
                Todas las funciones locales funcionan en tu dispositivo.
              </p>
            </div>
          )}

          {authFeedback && (
            <div
              role="status"
              className={`mt-4 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium ${
                authFeedback.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {authFeedback.text}
            </div>
          )}
        </section>

        {/* BLOQUE 2 — Tu plan Nutrievolution PRO */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    {isPro
                      ? "Nutrievolution PRO Activo"
                      : "Tu plan Nutrievolution PRO"}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isPro
                        ? "bg-primary text-on-primary"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {isPro
                      ? "PRO Activo (3 meses gratis)"
                      : `${
                          hydrated
                            ? Math.min(aiUsage.count, FREE_MONTHLY_AI_LIMIT)
                            : 0
                        } / ${FREE_MONTHLY_AI_LIMIT} análisis IA este mes`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {isPro
                    ? trialEndLabel
                      ? `Prueba gratuita activa hasta el ${trialEndLabel}${
                          trialDaysLeft !== null
                            ? ` (${trialDaysLeft} días restantes)`
                            : ""
                        }. Tienes IA ilimitada, Coach semanal y Análisis físico corporal.`
                      : "Tienes análisis IA ilimitados, Coach semanal y Análisis físico corporal desbloqueados."
                    : `Te quedan ${
                        hydrated && Number.isFinite(remainingAiAnalyses)
                          ? remainingAiAnalyses
                          : FREE_MONTHLY_AI_LIMIT
                      } análisis IA gratis este mes.`}
                </p>
              </div>
            </div>

            {isPro && (
              <button
                type="button"
                onClick={handleCancelTrial}
                disabled={billingLoading}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-error-container hover:text-on-error-container hover:border-error/30 disabled:opacity-50 cursor-pointer"
              >
                {billingLoading ? "Procesando..." : "Dar de baja PRO"}
              </button>
            )}
          </div>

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
                Análisis físico corporal IA
              </div>
            </div>
          )}

          {!isPro && (
            <div className="mt-5 rounded-2xl border border-primary/25 bg-gradient-to-br from-[#002D1E] via-[#00442D] to-[#00573A] p-5 sm:p-6 text-white shadow-botanical">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                    3 meses gratis sin tarjeta
                  </span>
                  <p className="font-display text-2xl font-semibold text-white">
                    Nutrievolution{" "}
                    <span className="italic text-[#FDE68A]">PRO</span>
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#ECF7F1]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Análisis de platos por foto, texto y etiquetas sin límites
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Coach Semanal IA y Análisis físico corporal por fotos
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      Después solo 1,99 €/mes · Cancelación gratuita en 1 clic
                    </li>
                  </ul>
                </div>

                <div className="flex flex-col gap-3 sm:min-w-[270px] rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-display text-3xl font-bold text-[#FDE68A]">
                        3 meses gratis
                      </span>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-[#E2F2E9]">
                      Sin tarjeta ni datos bancarios. Después{" "}
                      <strong>1,99 €/mes</strong>.
                    </p>
                  </div>

                  {!isLoggedIn ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={focusAuthForm}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm sm:text-base font-bold text-[#002D1E] shadow-md transition hover:brightness-105 cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" aria-hidden="true" />
                        Iniciar sesión para activar
                      </button>
                      <p className="text-center text-xs text-[#E2F2E9]">
                        Inicia sesión arriba para activar tus 3 meses gratis.
                      </p>
                    </div>
                  ) : trialExpired ? (
                    <div className="space-y-2.5">
                      <p className="rounded-xl bg-white/10 border border-[#FDE68A]/30 px-3 py-2.5 text-xs sm:text-sm text-[#FEF3C7] leading-relaxed">
                        Tus 3 meses gratis finalizaron y tu cuenta volvió al
                        plan Gratis (5 análisis IA/mes).{" "}
                        {ENABLE_REAL_PAYMENTS
                          ? "Puedes continuar en PRO por 1,99 €/mes."
                          : "Muy pronto podrás continuar en PRO por 1,99 €/mes."}
                      </p>
                      {ENABLE_REAL_PAYMENTS && (
                        <button
                          type="button"
                          onClick={handleContinuePaidPro}
                          disabled={billingLoading}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm font-bold text-[#002D1E] shadow-md transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                        >
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          {billingLoading
                            ? "Conectando..."
                            : "Continuar PRO por 1,99 €/mes"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleActivateFreeTrial}
                        disabled={billingLoading}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm sm:text-base font-bold text-[#002D1E] shadow-md transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                      >
                        {billingLoading ? (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                        {billingLoading
                          ? "Activando..."
                          : "Activar 3 meses gratis sin tarjeta"}
                      </button>
                      <p className="text-center text-xs font-medium text-[#E2F2E9]">
                        Activación inmediata · Cancela gratis cuando quieras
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
              className={`mt-4 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium ${
                billingMessage.type === "ok"
                  ? "bg-primary-soft text-on-primary-soft"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {billingMessage.text}
            </div>
          )}
        </section>

        {/* BLOQUE 3 — Google Health Connect (Android) */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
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
                      : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {nativeHealthAvailable && healthConnectConnected
                    ? "Conectado"
                    : nativeHealthAvailable
                      ? "Disponible en Android"
                      : "Importar / Exportar"}
                </span>
              </div>
              <p className="mt-1 text-sm text-on-surface-variant leading-relaxed">
                {nativeHealthAvailable && healthConnectConnected
                  ? "Sincronización automática activa: tus comidas y agua suben a Health Connect y tu peso/% grasa bajan solos."
                  : nativeHealthAvailable
                    ? "Conecta Nutrievolution con Google Health Connect para sincronizar comidas, agua, peso y % grasa automáticamente."
                    : "La sincronización automática funciona en la app Android. Desde web puedes importar peso/% grasa (CSV/JSON) o exportar tu nutrición."}
              </p>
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
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {healthBusy ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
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
                  <Download
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  Exportar nutrición (JSON)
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

        {/* Enlace discreto a Darse de baja */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tertiary/20 bg-tertiary-container/35 px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-on-tertiary-container">
            <ShieldAlert className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
            <span>¿Quieres eliminar tu cuenta y todos tus datos?</span>
          </div>
          <Link
            href="/legal/baja-cuenta"
            className="text-xs sm:text-sm font-bold text-tertiary underline underline-offset-2 hover:opacity-80"
          >
            Darse de baja
          </Link>
        </div>

        <LegalFooter
          compact
          className="rounded-3xl border border-outline-variant/60"
        />
      </div>
    </AppShell>
  );
}
