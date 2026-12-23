"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import { useNutritionStore } from "@/lib/store";
import { fetchWithAuth } from "@/lib/cloudSync";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";

export default function BajaCuentaPage() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const {
    isCloudConnected,
    cloudUserEmail,
    clearAllData,
    signOutAndResetSession,
  } = useNutritionStore();

  const [confirmChecked, setConfirmChecked] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isNative =
      Boolean(
        (window as unknown as { Capacitor?: unknown }).Capacitor
      ) || /; wv\)|Android.*Version\/\d/i.test(navigator.userAgent);
    if (isNative) {
      document.documentElement.classList.add("is-native-app");
    }
  }, []);

  const canDelete =
    confirmChecked && confirmText.trim().toUpperCase() === "ELIMINAR";

  async function handleDeleteNow() {
    if (!canDelete) return;
    setDeleting(true);
    setResult(null);

    const hasCloudSession = Boolean(cloudUserEmail);

    try {
      const res = await fetchWithAuth("/api/account/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cloudUserEmail || undefined,
          confirm: true,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (hasCloudSession && !res.ok) {
        setResult({
          type: "error",
          text:
            data.error ||
            data.message ||
            "No se pudo eliminar tu cuenta en el servidor. Inténtalo de nuevo o escríbenos al correo de soporte.",
        });
        return;
      }

      await clearAllData();
      await signOutAndResetSession();

      setResult({
        type: "ok",
        text: hasCloudSession
          ? "Tu cuenta y todos tus datos han sido eliminados permanentemente. Ya no podrás iniciar sesión con esa contraseña."
          : "Todos tus datos locales en este dispositivo han sido eliminados permanentemente.",
      });
      setConfirmChecked(false);
      setConfirmText("");
    } catch {
      if (hasCloudSession) {
        setResult({
          type: "error",
          text: "Error de conexión al intentar eliminar tu cuenta en el servidor. Comprueba tu conexión e inténtalo de nuevo.",
        });
      } else {
        await clearAllData();
        setResult({
          type: "ok",
          text: "Todos tus datos locales en este dispositivo han sido eliminados permanentemente.",
        });
        setConfirmChecked(false);
        setConfirmText("");
      }
    } finally {
      setDeleting(false);
    }
  }

  const mailtoHref = `mailto:${LEGAL_CONFIG.email}?subject=${encodeURIComponent(
    "Solicitud de baja de cuenta y eliminación de datos — Nutrievolution"
  )}&body=${encodeURIComponent(
    "Hola,\n\nSolicito la baja definitiva de mi cuenta de Nutrievolution y la eliminación completa de todos mis datos asociados.\n\nCorreo asociado a la cuenta: \n\nGracias."
  )}`;

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="mobile-safe-top sticky top-0 z-30 border-b border-outline-variant/70 bg-surface-lowest/95 pt-[max(env(safe-area-inset-top,0px),14px)] backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link
            href="/diario"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary-soft px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {tr("Volver a Nutrievolution", "Back to Nutrievolution")}
          </Link>
          <span className="hidden text-xs text-outline sm:inline">
            Google Play Data Safety · RGPD
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <article className="space-y-8 rounded-3xl bg-surface-lowest p-6 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-10">
          {/* Encabezado */}
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tertiary-container text-tertiary">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                {tr(
                  "Baja de Cuenta y Eliminación de Datos",
                  "Account & Data Deletion"
                )}
              </h1>
              <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                Página pública de eliminación de cuenta y datos personales de{" "}
                <strong className="text-on-surface">
                  {LEGAL_CONFIG.brandName}
                </strong>{" "}
                ({LEGAL_CONFIG.ownerName}).
              </p>
            </div>
          </div>

          {/* Qué se elimina y plazos */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-surface-low p-4">
              <h2 className="font-display text-sm font-bold text-on-surface">
                Qué datos se eliminan de forma permanente
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-on-surface-variant">
                <li>
                  Cuenta de usuario y credenciales (si creaste cuenta en la
                  nube).
                </li>
                <li>
                  Perfil metabólico, objetivos calóricos y preferencias
                  personales.
                </li>
                <li>
                  Todo el diario de comidas, registros de agua, recetas propias
                  y alimentos favoritos.
                </li>
                <li>
                  Historial de peso, porcentaje de grasa corporal y fotografías
                  de progreso.
                </li>
                <li>Historial de uso de IA asociado a tu cuenta.</li>
              </ul>
            </div>

            <div className="rounded-2xl bg-surface-low p-4">
              <h2 className="font-display text-sm font-bold text-on-surface">
                Plazos y excepciones legales
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-on-surface-variant">
                <li>
                  <strong className="text-on-surface">
                    Eliminación inmediata:
                  </strong>{" "}
                  El botón inferior borra al instante los datos locales del
                  dispositivo y ejecuta la baja de cuenta en servidor.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Solicitud por correo:
                  </strong>{" "}
                  Si no tienes sesión iniciada, tramitamos tu baja en un plazo
                  máximo de <strong>72 horas laborables</strong> (nunca superior
                  a 30 días conforme al RGPD).
                </li>
                <li>
                  <strong className="text-on-surface">
                    {tr("Facturación:", "Billing:")}
                  </strong>{" "}
                  {tr(
                    "Los justificantes fiscales de suscripciones PRO (si existieran) se conservan bloqueados solo durante el plazo legal tributario. Recuerda cancelar tu suscripción activa en Google Play para evitar futuros cobros.",
                    "Any tax records for PRO subscriptions are retained only for the mandatory legal period. Remember to cancel any active subscription in Google Play to prevent future charges."
                  )}
                </li>
              </ul>
            </div>
          </section>

          {/* Opción 1: Eliminación inmediata */}
          <section className="rounded-2xl border border-tertiary/30 bg-tertiary-container/35 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-on-tertiary-container">
                    Opción 1: Eliminar mi cuenta y todos mis datos ahora
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-on-tertiary-container/85 sm:text-sm">
                    {isCloudConnected
                      ? `Sesión detectada: ${cloudUserEmail}. Esta acción eliminará tu cuenta en la nube y todos los registros guardados en este dispositivo.`
                      : "Estás en modo local. Esta acción borrará de forma irreversible todos tus registros, recetas y fotografías de progreso almacenados en este dispositivo."}
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-on-surface">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-outline accent-tertiary"
                  />
                  <span>
                    Entiendo que esta acción es permanente e irreversible y que
                    perderé todo mi historial y fotografías si no he descargado
                    una copia previa.
                  </span>
                </label>

                <div className="max-w-xs">
                  <label
                    htmlFor="confirm-delete-input"
                    className="mb-1 block text-xs font-semibold text-on-surface"
                  >
                    Escribe <span className="font-mono">ELIMINAR</span> para
                    confirmar
                  </label>
                  <input
                    id="confirm-delete-input"
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="ELIMINAR"
                    className="w-full rounded-xl border border-outline-variant bg-surface-lowest px-3.5 py-2 text-sm text-on-surface outline-none focus:border-tertiary"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDeleteNow}
                  disabled={!canDelete || deleting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-tertiary px-5 py-2.5 text-xs font-semibold text-on-tertiary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {deleting
                    ? "Eliminando datos..."
                    : "Eliminar cuenta y todos mis datos"}
                </button>

                {result && (
                  <div
                    role="status"
                    className={`space-y-3 rounded-2xl p-4 text-xs font-medium sm:text-sm ${
                      result.type === "ok"
                        ? "bg-primary-soft text-on-primary-soft"
                        : "border border-error/30 bg-error-container text-on-error-container"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {result.type === "ok" ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{result.text}</span>
                    </div>
                    {result.type === "ok" && (
                      <Link
                        href="/diario"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary transition hover:bg-primary-container sm:text-sm"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Volver a Nutrievolution
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Opción 2: Solicitud sin iniciar sesión */}
          <section className="rounded-2xl border border-outline-variant/70 bg-surface-low/60 p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-on-surface">
              Opción 2: Solicitar la baja sin iniciar sesión (por correo)
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              Si desinstalaste la app de Android o no puedes acceder a tu
              cuenta, envíanos un correo indicando la dirección asociada a tu
              registro y procederemos a eliminar todos tus datos y confirmarte
              la baja por escrito.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <a
                href={mailtoHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Solicitar baja a {LEGAL_CONFIG.email}
              </a>
              <span className="text-xs text-outline">
                Titular: {LEGAL_CONFIG.ownerName} · {LEGAL_CONFIG.address}
              </span>
            </div>
          </section>

          {/* Botón claro y grande para volver a la app desde cualquier móvil */}
          <div className="pt-2">
            <Link
              href="/diario"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-on-primary shadow-sm transition hover:bg-primary-container sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Volver a Nutrievolution
            </Link>
          </div>
        </article>
      </main>

      <LegalFooter />
    </div>
  );
}
