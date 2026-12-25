"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  HardDrive,
  HeartPulse,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";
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
import { signInWithGoogle } from "@/lib/cloudSync";
import {
  FREE_MONTHLY_AI_LIMIT,
  PLAY_STORE_APP_URL,
  PLAY_SUBSCRIPTIONS_MANAGE_URL,
  activateFreeProTrial,
  cancelFreeProTrial,
  isNativePlayBillingAvailable,
  restoreNativePlayBillingPurchases,
  startNativePlayBillingPurchase,
} from "@/lib/billing";

function GoogleLogoSvg() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function computeDaysLeft(iso?: string): number | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}

function formatDateLocalized(iso: string | undefined, locale: "es" | "en"): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "es-ES", {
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
            <span>...</span>
          </div>
        </AppShell>
      }
    >
      <CuentaPageContent />
    </Suspense>
  );
}

function CuentaPageContent() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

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
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">(
    "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Plan PRO state
  const [billingLoading, setBillingLoading] = useState(false);
  const [restoringPlay, setRestoringPlay] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const autoSyncedEmailRef = useRef<string | null>(null);

  // Health Connect state
  const healthFileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeHealthAvailable = hydrated && isNativeHealthConnectAvailable();
  const nativePlayAvailable = hydrated && isNativePlayBillingAvailable();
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
  const trialEndLabel = formatDateLocalized(subscription.trialEndsAt, locale);
  const trialDaysLeft = computeDaysLeft(subscription.trialEndsAt);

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

  async function handleGoogleSignIn() {
    setAuthFeedback(null);
    setGoogleLoading(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setAuthFeedback({
          type: "error",
          text:
            res.error ||
            tr(
              "No se pudo iniciar sesión con Google. Inténtalo de nuevo.",
              "Could not sign in with Google. Please try again."
            ),
        });
      }
    } catch {
      setAuthFeedback({
        type: "error",
        text: tr(
          "Error al conectar con Google. Inténtalo de nuevo.",
          "Error connecting to Google. Please try again."
        ),
      });
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthFeedback(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setAuthFeedback({
        type: "error",
        text: tr(
          "La sincronización en la nube no está activada en este servidor.",
          "Cloud sync is not enabled on this server."
        ),
      });
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAuthFeedback({
        type: "error",
        text: tr(
          "Introduce un correo electrónico válido para enviarte el enlace.",
          "Enter a valid email address so we can send you the reset link."
        ),
      });
      return;
    }

    setAuthLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/reset-password`;
      const { error } = await client.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });
      if (error) {
        setAuthFeedback({ type: "error", text: error.message });
      } else {
        setAuthFeedback({
          type: "ok",
          text: tr(
            `Hemos enviado un enlace de recuperación a ${trimmedEmail}. Revisa tu bandeja de entrada y la carpeta de spam.`,
            `We have sent a password reset link to ${trimmedEmail}. Please check your inbox and spam folder.`
          ),
        });
      }
    } catch (err) {
      setAuthFeedback({
        type: "error",
        text:
          err instanceof Error && err.message
            ? err.message
            : tr(
                "No se pudo enviar el correo de recuperación. Inténtalo de nuevo.",
                "Could not send the recovery email. Please try again."
              ),
      });
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthFeedback(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setAuthFeedback({
        type: "error",
        text: tr(
          "La sincronización en la nube no está activada en este servidor. Tus datos siguen guardándose en este dispositivo.",
          "Cloud sync is not enabled on this server. Your data remains safely stored on this device."
        ),
      });
      return;
    }

    if (!email.trim() || password.length < 6) {
      setAuthFeedback({
        type: "error",
        text: tr(
          "Introduce un correo válido y una contraseña de al menos 6 caracteres.",
          "Enter a valid email and a password of at least 6 characters."
        ),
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
              ? tr(
                  "Sesión iniciada correctamente. ¡Nutrievolution PRO activo!",
                  "Signed in successfully. Nutrievolution PRO is active!"
                )
              : tr(
                  "Sesión iniciada correctamente. Tu cuenta ya está vinculada.",
                  "Signed in successfully. Your account is now linked."
                ),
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
            text: tr(
              "Cuenta creada. Revisa tu correo electrónico para confirmarla e iniciar sesión.",
              "Account created. Check your email inbox to confirm it and sign in."
            ),
          });
        }
      }
    } catch {
      setAuthFeedback({
        type: "error",
        text: tr(
          "No se pudo conectar con el servicio de acceso. Inténtalo de nuevo.",
          "Could not connect to the authentication service. Please try again."
        ),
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
        text: tr(
          "Has cerrado sesión correctamente.",
          "You have signed out successfully."
        ),
      });
    } catch {
      setAuthFeedback({
        type: "error",
        text: tr(
          "No se pudo cerrar la sesión. Inténtalo de nuevo.",
          "Could not sign out. Please try again."
        ),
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
          text: tr(
            "¡Nutrievolution PRO activado! Disfrutas de 3 meses gratis sin tarjeta.",
            "Nutrievolution PRO activated! Enjoy 3 free months with no card required."
          ),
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
            tr(
              "No se pudo activar la prueba gratuita en este momento.",
              "Could not activate the free trial right now."
            ),
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleNativePlayPurchase() {
    if (!isLoggedIn) {
      focusAuthForm();
      return;
    }
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      const res = await startNativePlayBillingPurchase();
      if (res.ok) {
        activateProSubscription({
          status: "active",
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
          text: tr(
            "¡Nutrievolution PRO activado con Google Play!",
            "Nutrievolution PRO activated via Google Play!"
          ),
        });
      } else if (!res.canceled) {
        setBillingMessage({
          type: "error",
          text:
            res.error ||
            tr(
              "No se pudo completar la suscripción en Google Play.",
              "Could not complete the Google Play subscription."
            ),
        });
      }
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleRestorePlayPurchases() {
    if (!isLoggedIn) {
      focusAuthForm();
      return;
    }
    setRestoringPlay(true);
    setBillingMessage(null);
    try {
      const res = await restoreNativePlayBillingPurchases();
      await refreshSubscriptionStatus(
        cloudUserEmail ?? undefined,
        cloudUserId ?? undefined
      );
      await refreshAiQuota();
      setBillingMessage({
        type: res.ok && res.active ? "ok" : "error",
        text:
          res.ok && res.active
            ? tr(
                "¡Compra de Google Play restaurada! Tu plan PRO está activo.",
                "Google Play purchase restored! Your PRO plan is active."
              )
            : res.error ||
              tr(
                "No se encontraron suscripciones activas en Google Play para esta cuenta.",
                "No active Google Play subscriptions were found for this account."
              ),
      });
    } finally {
      setRestoringPlay(false);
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
          text: tr(
            "Has dado de baja Nutrievolution PRO. Tu cuenta ha vuelto al plan Gratis (5 análisis IA/mes).",
            "Nutrievolution PRO canceled. Your account is back on the Free plan (5 AI analyses/month)."
          ),
        });
      } else {
        setBillingMessage({
          type: "error",
          text:
            res.error ||
            tr(
              "No se pudo dar de baja el plan PRO.",
              "Could not cancel the PRO plan."
            ),
        });
      }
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
              ? tr(
                  "Google Health Connect conectado. Sincronización automática activa.",
                  "Google Health Connect connected. Automatic sync is active."
                )
              : tr(
                  "No se concedieron los permisos de Google Health Connect.",
                  "Google Health Connect permissions were not granted."
                )),
        });
      } else {
        setHealthMessage({
          type: "ok",
          text: tr(
            "Google Health Connect conectado.",
            "Google Health Connect connected."
          ),
        });
      }
    } catch {
      setHealthMessage({
        type: "error",
        text: tr(
          "No se pudo conectar con Google Health Connect.",
          "Could not connect to Google Health Connect."
        ),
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
              ? tr(
                  "Peso y % grasa sincronizados desde Google Health Connect.",
                  "Weight and body fat % synced from Google Health Connect."
                )
              : tr(
                  "No se encontraron nuevos registros en Google Health Connect.",
                  "No new records found in Google Health Connect."
                )),
        });
      } else {
        setHealthMessage({
          type: "ok",
          text: tr(
            "Sincronización de peso y % grasa completada.",
            "Weight and body fat % sync completed."
          ),
        });
      }
    } catch {
      setHealthMessage({
        type: "error",
        text: tr(
          "Error al sincronizar peso y % grasa.",
          "Error syncing weight and body fat %."
        ),
      });
    } finally {
      setHealthBusy(false);
    }
  }

  function handleDisconnectHealthConnect() {
    disconnectHealthConnect();
    setHealthMessage({
      type: "ok",
      text: tr(
        "Sincronización con Google Health Connect desconectada.",
        "Google Health Connect sync disconnected."
      ),
    });
  }

  function handleExportHealthConnectJson() {
    const res = exportNutritionForHealthConnect(dailyLogs);
    setHealthMessage({
      type: "ok",
      text: tr(
        `Exportados ${res.count} registros nutricionales (${res.filename}).`,
        `Exported ${res.count} nutrition records (${res.filename}).`
      ),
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
          text: tr(
            "No se encontraron registros válidos de peso o % grasa en el archivo CSV/JSON.",
            "No valid weight or body fat % records were found in the CSV/JSON file."
          ),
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
        text: tr(
          `Importados ${metrics.length} registros corporales (${appliedWeights} pesos añadidos a Evolución).`,
          `Imported ${metrics.length} body records (${appliedWeights} weights added to Progress).`
        ),
      });
    } catch {
      setHealthMessage({
        type: "error",
        text: tr(
          "No se pudo leer el archivo seleccionado.",
          "Could not read the selected file."
        ),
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
          <h1 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
            {tr("Tu cuenta", "Your account")}
          </h1>
          <p className="text-sm sm:text-base text-on-surface-variant">
            {tr(
              "Acceso a tu perfil, plan Nutrievolution PRO y conexión con Google Health Connect.",
              "Manage your profile, Nutrievolution PRO plan, and Google Health Connect."
            )}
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
                      : tr(
                          "Iniciar sesión o crear cuenta",
                          "Sign in or create account"
                        )}
                  </h2>
                  {isCloudConnected && (
                    <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-on-primary-soft">
                      {tr("Conectada", "Connected")}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-on-surface-variant break-words">
                  {isCloudConnected
                    ? tr(
                        "Tus datos se guardan y recuperan solos en la nube. Tus fotos corporales se quedan únicamente en este dispositivo.",
                        "Your data is automatically backed up and synced in the cloud. Your body photos stay private on this device only."
                      )
                    : tr(
                        "Crea una cuenta gratis en 10 segundos para usar la IA, guardar tus datos en la nube y activar 3 meses PRO gratis.",
                        "Create a free account in 10 seconds to use AI features, back up your data in the cloud, and unlock 3 free months of PRO."
                      )}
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
                {tr("Cerrar sesión", "Sign out")}
              </button>
            )}
          </div>

          {!isCloudConnected && supabaseReady && (
            <div className="mt-5 border-t border-outline-variant/60 pt-5 space-y-4">
              {/* Botón Continuar con Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || authLoading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border-2 border-outline-variant bg-white px-4 py-2.5 text-sm sm:text-base font-semibold text-on-surface shadow-xs transition hover:bg-surface-low active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <GoogleLogoSvg />
                )}
                <span>
                  {tr("Continuar con Google", "Continue with Google")}
                </span>
              </button>

              <div className="flex items-center gap-3 text-xs text-on-surface-variant">
                <span className="h-px flex-1 bg-outline-variant/70" />
                <span>{tr("o con tu correo", "or with your email")}</span>
                <span className="h-px flex-1 bg-outline-variant/70" />
              </div>

              <div className="inline-flex rounded-xl bg-surface-low p-1">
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
                  {tr("Iniciar sesión", "Sign in")}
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
                  {tr("Crear cuenta gratis", "Create free account")}
                </button>
              </div>

              {authMode === "forgot" ? (
                <form onSubmit={handleForgotPassword} className="space-y-3">
                  <div>
                    <label
                      htmlFor="cuenta-email-forgot"
                      className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
                    >
                      {tr("Correo electrónico", "Email address")}
                    </label>
                    <input
                      ref={emailInputRef}
                      id="cuenta-email-forgot"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={tr("tu@correo.es", "you@email.com")}
                      className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 text-base text-on-surface outline-none transition focus:border-primary"
                    />
                    <p className="mt-1.5 text-xs text-on-surface-variant">
                      {tr(
                        "Te enviaremos un enlace seguro para elegir una nueva contraseña.",
                        "We will email you a secure link to choose a new password."
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                    >
                      {authLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      )}
                      {tr("Enviar enlace de recuperación", "Send reset link")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("login");
                        setAuthFeedback(null);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-primary hover:bg-primary-soft/60 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      {tr("Volver a iniciar sesión", "Back to sign in")}
                    </button>
                  </div>
                </form>
              ) : (
              <form
                onSubmit={handleAuthSubmit}
                className="grid gap-3 sm:grid-cols-2"
              >
                <div>
                  <label
                    htmlFor="cuenta-email"
                    className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
                  >
                    {tr("Correo electrónico", "Email address")}
                  </label>
                  <input
                    ref={emailInputRef}
                    id="cuenta-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={tr("tu@correo.es", "you@email.com")}
                    className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 text-base text-on-surface outline-none transition focus:border-primary"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="cuenta-password"
                      className="block text-xs sm:text-sm font-semibold text-on-surface-variant"
                    >
                      {tr("Contraseña", "Password")}
                    </label>
                    {authMode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("forgot");
                          setAuthFeedback(null);
                        }}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {tr(
                          "¿Has olvidado tu contraseña?",
                          "Forgot your password?"
                        )}
                      </button>
                    )}
                  </div>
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
                    placeholder={tr("Mínimo 6 caracteres", "At least 6 characters")}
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
                        {tr("Entrar con mi cuenta", "Sign in with email")}
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        {tr("Crear cuenta gratis", "Create free account")}
                      </>
                    )}
                  </button>
                </div>
              </form>
              )}
            </div>
          )}

          {!supabaseReady && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-low p-3.5 text-sm text-on-surface-variant">
              <CloudOff
                className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p>
                {tr(
                  "La sincronización en la nube no está activada en este despliegue. Todas las funciones locales funcionan en tu dispositivo.",
                  "Cloud sync is not active in this deployment. All local features work directly on your device."
                )}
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

        {/* BLOQUE 2 — Tu plan Nutrievolution PRO (Google Play Billing) */}
        <section className="overflow-hidden rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    {isPro
                      ? tr(
                          "Nutrievolution PRO Activo",
                          "Nutrievolution PRO Active"
                        )
                      : tr(
                          "Tu plan Nutrievolution PRO",
                          "Your Nutrievolution PRO plan"
                        )}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isPro
                        ? "bg-primary text-on-primary"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {isPro
                      ? subscription.provider === "google_play"
                        ? tr("PRO Activo · Google Play", "PRO Active · Google Play")
                        : tr("PRO Activo (3 meses gratis)", "PRO Active (3 free months)")
                      : tr(
                          `${
                            hydrated
                              ? Math.min(aiUsage.count, FREE_MONTHLY_AI_LIMIT)
                              : 0
                          } / ${FREE_MONTHLY_AI_LIMIT} análisis IA este mes`,
                          `${
                            hydrated
                              ? Math.min(aiUsage.count, FREE_MONTHLY_AI_LIMIT)
                              : 0
                          } / ${FREE_MONTHLY_AI_LIMIT} AI analyses this month`
                        )}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {isPro
                    ? trialEndLabel
                      ? tr(
                          `Prueba gratuita activa hasta el ${trialEndLabel}${
                            trialDaysLeft !== null
                              ? ` (${trialDaysLeft} días restantes)`
                              : ""
                          }. Tienes IA ilimitada y Análisis físico corporal.`,
                          `Free trial active until ${trialEndLabel}${
                            trialDaysLeft !== null
                              ? ` (${trialDaysLeft} days left)`
                              : ""
                          }. Unlimited AI and Body Analysis are unlocked.`
                        )
                      : tr(
                          "Tienes análisis IA ilimitados y Análisis físico corporal desbloqueados.",
                          "Unlimited AI analyses and AI Body Analysis are unlocked."
                        )
                    : tr(
                        `Te quedan ${
                          hydrated && Number.isFinite(remainingAiAnalyses)
                            ? remainingAiAnalyses
                            : FREE_MONTHLY_AI_LIMIT
                        } análisis IA gratis este mes.`,
                        `You have ${
                          hydrated && Number.isFinite(remainingAiAnalyses)
                            ? remainingAiAnalyses
                            : FREE_MONTHLY_AI_LIMIT
                        } free AI analyses left this month.`
                      )}
                </p>
              </div>
            </div>

            {isPro && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {subscription.provider === "google_play" || nativePlayAvailable ? (
                  <a
                    href={PLAY_SUBSCRIPTIONS_MANAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container"
                  >
                    <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
                    {tr("Gestionar en Google Play", "Manage on Google Play")}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleCancelTrial}
                    disabled={billingLoading}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-error-container hover:text-on-error-container hover:border-error/30 disabled:opacity-50 cursor-pointer"
                  >
                    {billingLoading
                      ? tr("Procesando...", "Processing...")
                      : tr("Dar de baja PRO", "Cancel PRO")}
                  </button>
                )}
              </div>
            )}
          </div>

          {isPro && (
            <div className="mt-4 rounded-2xl bg-primary-soft/60 border border-primary/20 p-4 grid gap-2 sm:grid-cols-3 text-xs sm:text-sm text-on-primary-soft">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                {tr("Análisis IA ilimitados", "Unlimited AI analyses")}
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                {tr("Lector de etiquetas IA", "AI nutrition label reader")}
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                {tr("Análisis físico corporal IA", "AI body physique analysis")}
              </div>
            </div>
          )}

          {!isPro && (
            <div className="mt-5 rounded-2xl border border-primary/25 bg-gradient-to-br from-[#002D1E] via-[#00442D] to-[#00573A] p-5 sm:p-6 text-white shadow-botanical">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                    {trialExpired
                      ? tr("Plan PRO · 1,99 €/mes", "PRO Plan · €1.99/month")
                      : tr(
                          "3 meses gratis sin tarjeta",
                          "3 months free · no card needed"
                        )}
                  </span>
                  <p className="font-display text-2xl font-semibold text-white">
                    Nutrievolution{" "}
                    <span className="italic text-[#FDE68A]">PRO</span>
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#ECF7F1]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      {tr(
                        "Análisis de platos por foto, texto y etiquetas sin límites",
                        "Unlimited AI photo, natural text, and nutrition label scans"
                      )}
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      {tr(
                        "Análisis físico corporal y prioridades de entrenamiento IA",
                        "AI body progress analysis and personalized training priorities"
                      )}
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
                      {tr(
                        "Después solo 1,99 €/mes · Cancelación gratuita en cualquier momento",
                        "Then just €1.99/month · Free cancellation anytime"
                      )}
                    </li>
                  </ul>
                </div>

                <div className="flex flex-col gap-3 sm:min-w-[270px] rounded-2xl bg-white/10 border border-white/15 p-4">
                  <div>
                    <span className="font-display text-2xl sm:text-3xl font-bold text-[#FDE68A]">
                      {trialExpired
                        ? tr("1,99 €/mes", "€1.99/mo")
                        : tr("3 meses gratis", "3 months free")}
                    </span>
                    <p className="mt-1 text-xs sm:text-sm text-[#E2F2E9]">
                      {trialExpired
                        ? tr(
                            "Cancela cuando quieras desde Google Play.",
                            "Cancel anytime from Google Play."
                          )
                        : tr(
                            "Sin tarjeta. Después 1,99 €/mes.",
                            "No card needed. Then €1.99/month."
                          )}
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
                        {tr("Iniciar sesión para activar", "Sign in to activate")}
                      </button>
                      <p className="text-center text-xs text-[#E2F2E9]">
                        {tr(
                          "Inicia sesión arriba para activar tus 3 meses gratis.",
                          "Sign in above to activate your 3 free months."
                        )}
                      </p>
                    </div>
                  ) : nativePlayAvailable ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleNativePlayPurchase}
                        disabled={billingLoading}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm font-bold text-[#002D1E] shadow-md transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                      >
                        {billingLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                        {trialExpired
                          ? tr(
                              "Suscribirse por 1,99 €/mes en Google Play",
                              "Subscribe for €1.99/month on Google Play"
                            )
                          : tr(
                              "Activar 3 meses gratis en Google Play",
                              "Activate 3 free months on Google Play"
                            )}
                      </button>

                      <button
                        type="button"
                        onClick={handleRestorePlayPurchases}
                        disabled={restoringPlay}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${restoringPlay ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                        {tr(
                          "Restaurar compra de Google Play",
                          "Restore Google Play purchase"
                        )}
                      </button>

                      <a
                        href={PLAY_SUBSCRIPTIONS_MANAGE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-center text-xs font-medium text-[#C8E7D4] underline underline-offset-2 hover:text-white"
                      >
                        {tr("Gestionar en Google Play", "Manage on Google Play")}
                      </a>
                    </div>
                  ) : trialExpired ? (
                    <div className="space-y-2.5">
                      <p className="rounded-xl bg-white/10 border border-[#FDE68A]/30 px-3 py-2 text-xs text-[#FEF3C7] leading-relaxed">
                        {tr(
                          "Ya has disfrutado tus 3 meses gratis. Continúa con Nutrievolution PRO desde la app de Google Play.",
                          "You have already used your 3 free months. Continue Nutrievolution PRO in the Google Play app."
                        )}
                      </p>
                      <a
                        href={PLAY_STORE_APP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] px-4 py-3 text-sm font-bold text-[#002D1E] shadow-md transition hover:brightness-105 text-center"
                      >
                        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {tr(
                            "Suscribirse por 1,99 €/mes en la app de Google Play",
                            "Subscribe for €1.99/month in the Google Play app"
                          )}
                        </span>
                      </a>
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
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                        {billingLoading
                          ? tr("Activando...", "Activating...")
                          : tr(
                              "Activar 3 meses gratis sin tarjeta",
                              "Activate 3 free months · no card"
                            )}
                      </button>
                      <p className="text-center text-xs font-medium text-[#E2F2E9]">
                        {tr(
                          "Activación inmediata · Cancela gratis cuando quieras",
                          "Instant activation · Free cancellation anytime"
                        )}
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
        <section className="overflow-hidden rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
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
                    ? tr("Conectado", "Connected")
                    : nativeHealthAvailable
                      ? tr("Disponible en Android", "Available on Android")
                      : tr("Importar / Exportar", "Import / Export")}
                </span>
              </div>
              <p className="mt-1 text-sm text-on-surface-variant leading-relaxed">
                {nativeHealthAvailable && healthConnectConnected
                  ? tr(
                      "Sincronización automática activa: tus comidas y agua suben a Health Connect y tu peso/% grasa bajan solos.",
                      "Automatic sync is active: your meals and water sync to Health Connect and your weight/body fat % import automatically."
                    )
                  : nativeHealthAvailable
                    ? tr(
                        "Conecta Nutrievolution con Google Health Connect para sincronizar comidas, agua, peso y % grasa automáticamente.",
                        "Connect Nutrievolution with Google Health Connect to sync meals, water, weight, and body fat % automatically."
                      )
                    : tr(
                        "La sincronización automática funciona en la app Android. Desde web puedes importar peso/% grasa (CSV/JSON) o exportar tu nutrición.",
                        "Automatic sync runs in the Android app. On web you can import weight/body fat % (CSV/JSON) or export your nutrition."
                      )}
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
                    {tr("Sincronizar peso y grasa ahora", "Sync weight & body fat now")}
                  </button>
                  <button
                    type="button"
                    disabled={healthBusy}
                    onClick={handleDisconnectHealthConnect}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50 cursor-pointer"
                  >
                    {tr("Desconectar", "Disconnect")}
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
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Activity className="h-4 w-4" aria-hidden="true" />
                  )}
                  {tr("Conectar con Google Health Connect", "Connect Google Health Connect")}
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
                  {tr("Importar peso / grasa (CSV o JSON)", "Import weight / fat (CSV or JSON)")}
                </button>

                <button
                  type="button"
                  onClick={handleExportHealthConnectJson}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-surface transition hover:bg-surface-container cursor-pointer"
                >
                  <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                  {tr("Exportar nutrición (JSON)", "Export nutrition (JSON)")}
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
            <span>
              {tr(
                "¿Quieres eliminar tu cuenta y todos tus datos?",
                "Want to delete your account and all your data?"
              )}
            </span>
          </div>
          <Link
            href="/legal/baja-cuenta"
            className="text-xs sm:text-sm font-bold text-tertiary underline underline-offset-2 hover:opacity-80"
          >
            {tr("Darse de baja", "Delete account")}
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
