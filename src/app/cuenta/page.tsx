"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  CreditCard,
  Download,
  ExternalLink,
  HardDrive,
  LogIn,
  LogOut,
  ShieldAlert,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import LegalFooter from "@/components/LegalFooter";
import { useNutritionStore } from "@/lib/store";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import {
  FREE_MONTHLY_AI_LIMIT,
  getActiveBillingProvider,
  openStripeBillingPortal,
  PRO_MONTHLY_PRICE_EUR,
  PRO_YEARLY_PRICE_EUR,
  startPlayBillingPurchase,
  startStripeCheckout,
} from "@/lib/billing";
import type { BillingInterval } from "@/types/nutrition";

export default function CuentaPage() {
  const {
    hydrated,
    isCloudConnected,
    cloudUserEmail,
    profile,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    dailyLogs,
    progressPhotos,
    savedRecipes,
    updateProfile,
    updateSubscription,
    exportBackupJson,
    importBackupJson,
  } = useNutritionStore();

  const supabaseReady = isSupabaseConfigured();

  // Auth form state
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Billing state
  const [interval, setInterval] = useState<BillingInterval>("yearly");
  const [billingProvider, setBillingProvider] = useState<
    "stripe" | "google_play"
  >("stripe");
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Backup state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const provider = getActiveBillingProvider();
    setBillingProvider(provider === "google_play" ? "google_play" : "stripe");
  }, []);

  const isPro =
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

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
          updateProfile({ email: data.user?.email || email.trim() });
          setPassword("");
          setAuthFeedback({
            type: "ok",
            text: "Sesión iniciada correctamente. Tu cuenta ya está vinculada.",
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
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setAuthLoading(true);
    setAuthFeedback(null);
    try {
      await client.auth.signOut();
      setAuthFeedback({
        type: "ok",
        text: "Has cerrado sesión. Sigues operando en modo local privado en este dispositivo.",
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
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      if (billingProvider === "google_play") {
        const res = await startPlayBillingPurchase(interval);
        if (res.ok) {
          updateSubscription({
            tier: "pro",
            status: "active",
            provider: "google_play",
            interval,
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
            interval,
            customerEmail: cloudUserEmail || profile.email,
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
          interval,
          cloudUserEmail || profile.email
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

  async function handleManageBilling() {
    setBillingLoading(true);
    setBillingMessage(null);
    try {
      let portalUrl: string | undefined;
      let portalError: string | undefined;

      try {
        const stripeRes = await fetch("/api/stripe/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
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
        const fallback = await openStripeBillingPortal();
        portalUrl = fallback.url;
        portalError = fallback.error;
      }

      if (portalUrl) {
        window.location.href = portalUrl;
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

  return (
    <AppShell activeTab="cuenta">
      <div className="mx-auto max-w-4xl space-y-6 pb-8">
        {/* Cabecera */}
        <header className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
            Cuenta y suscripción
          </h1>
          <p className="text-sm text-on-surface-variant">
            Gestiona tu privacidad local, sincronización opcional en la nube,
            plan PRO y copias de seguridad.
          </p>
        </header>

        {/* Estado de almacenamiento / Cuenta */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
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
                    : "Todos tus registros de comidas, peso, agua y fotos corporales se guardan exclusivamente en este navegador (IndexedDB). No necesitas registrarte para usar Nutrievolution."}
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
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-low p-3.5 text-xs text-on-surface-variant">
              <CloudOff
                className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p>
                La sincronización en la nube (Supabase) es opcional y no está
                activada todavía en este despliegue. Todas las funciones del
                diario, gráficas e IA funcionan en modo local privado.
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
                    {isPro ? "Nutrievolution PRO activo" : "Plan Gratis actual"}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isPro
                        ? "bg-primary text-on-primary"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {isPro
                      ? "IA ilimitada"
                      : `${
                          hydrated
                            ? Math.min(aiUsage.count, FREE_MONTHLY_AI_LIMIT)
                            : 0
                        } / ${FREE_MONTHLY_AI_LIMIT} análisis IA este mes`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {isPro
                    ? "Disfrutas de análisis fotográficos ilimitados, lector de etiquetas nutricionales y Coach Semanal IA."
                    : `Te quedan ${
                        hydrated && Number.isFinite(remainingAiAnalyses)
                          ? remainingAiAnalyses
                          : FREE_MONTHLY_AI_LIMIT
                      } análisis con IA gratuitos este mes. Pasa a PRO para desbloquear IA ilimitada y Coach Semanal.`}
                </p>
              </div>
            </div>

            {isPro && billingProvider === "stripe" && (
              <button
                type="button"
                onClick={handleManageBilling}
                disabled={billingLoading}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Gestionar suscripción
              </button>
            )}
          </div>

          {!isPro && (
            <div className="mt-5 rounded-2xl border border-primary/20 bg-primary-soft/45 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <p className="font-display text-base font-bold text-on-primary-soft">
                    Nutrievolution PRO
                  </p>
                  <ul className="space-y-1 text-xs text-on-surface-variant">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      Análisis de platos por foto y lenguaje natural ilimitados
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      Lectura automática de etiquetas nutricionales con IA
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      Coach Nutricional Semanal personalizado y Stories 9:16
                    </li>
                  </ul>
                </div>

                <div className="flex flex-col gap-2.5 sm:min-w-[240px]">
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-lowest p-1 ring-1 ring-outline-variant/60">
                    <button
                      type="button"
                      onClick={() => setInterval("monthly")}
                      className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition ${
                        interval === "monthly"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="block tabular-nums">
                        {PRO_MONTHLY_PRICE_EUR.toFixed(2).replace(".", ",")} €
                      </span>
                      <span className="text-[10px] opacity-85">al mes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInterval("yearly")}
                      className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition ${
                        interval === "yearly"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="block tabular-nums">
                        {PRO_YEARLY_PRICE_EUR.toFixed(2).replace(".", ",")} €
                      </span>
                      <span className="text-[10px] opacity-85">
                        al año (-33%)
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartUpgrade}
                    disabled={billingLoading}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50"
                  >
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    {billingLoading
                      ? "Conectando..."
                      : billingProvider === "google_play"
                        ? "Suscribirme con Google Play"
                        : "Activar Nutrievolution PRO"}
                  </button>
                  <p className="text-center text-[11px] text-outline">
                    Cancela cuando quieras sin permanencia.
                  </p>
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

        {/* Copia de seguridad y Exportación */}
        <section className="rounded-3xl bg-surface-lowest p-5 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-6">
          <h2 className="font-display text-lg font-bold text-on-surface">
            Copia de seguridad y portabilidad (RGPD)
          </h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Exporta todo tu historial en un archivo JSON estándar o restaura una
            copia anterior cuando cambies de dispositivo.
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
