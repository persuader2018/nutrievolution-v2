"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";

export default function TerminosPage() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isNative =
      Boolean((window as unknown as { Capacitor?: unknown }).Capacitor) ||
      /; wv\)|Android.*Version\/\d/i.test(navigator.userAgent);
    if (isNative) {
      document.documentElement.classList.add("is-native-app");
    }
  }, []);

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
            {tr("Actualizado:", "Updated:")} {LEGAL_CONFIG.lastUpdated}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <article className="rounded-3xl bg-surface-lowest p-6 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                {tr("Términos y Condiciones de Uso", "Terms of Service")}
              </h1>
              <p className="text-xs text-on-surface-variant">
                {tr(
                  "Condiciones aplicables a Nutrievolution y suscripción Nutrievolution PRO",
                  "Terms governing Nutrievolution and Nutrievolution PRO subscriptions"
                )}
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("1. Naturaleza del servicio y aviso médico", "1. Service & Medical Disclaimer")}
              </h2>
              <p>
                {tr(
                  "Nutrievolution ofrece herramientas de registro alimentario, hidratación, cálculo metabólico y estimación nutricional mediante IA con fines exclusivamente informativos y educativos. No sustituye el criterio de un médico ni de un dietista-nutricionista.",
                  "Nutrievolution provides meal logging, hydration tracking, metabolic calculations, and AI nutrition estimates strictly for informational purposes. It does not replace advice from a physician or registered dietitian."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("2. Plan Gratis y Nutrievolution PRO (Google Play Billing)", "2. Free Plan & Nutrievolution PRO (Google Play Billing)")}
              </h2>
              <p>
                {tr(
                  "El Plan Gratis incluye diario completo, base de alimentos, escáner, hidratación y hasta 5 análisis de IA al mes. Nutrievolution PRO ofrece 3 meses gratis sin tarjeta y, posteriormente, suscripción mensual de 1,99 €/mes gestionada exclusivamente a través de Google Play Billing.",
                  "The Free Plan includes the full diary, food database, barcode scanner, hydration, and up to 5 AI analyses per month. Nutrievolution PRO includes 3 months free (no card required) and then €1.99/month billed exclusively through Google Play Billing."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("3. Cancelación y gestión de suscripciones", "3. Cancellation & Subscription Management")}
              </h2>
              <p>
                {tr(
                  "Puedes cancelar tu suscripción en cualquier momento y sin penalización desde la sección de Suscripciones de Google Play (o desde Cuenta durante la prueba gratuita). Tras cancelar, conservarás el acceso hasta el final del periodo activo.",
                  "You may cancel your subscription at any time without penalty from Google Play Subscriptions (or directly in Account during the free trial). Access continues until the end of the active period."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("4. Baja de cuenta y contacto", "4. Account Deletion & Contact")}
              </h2>
              <p>
                {tr(
                  "Puedes solicitar la eliminación permanente de tu cuenta y datos en cualquier momento en ",
                  "You can permanently delete your account and data at any time on "
                )}
                <Link href="/legal/baja-cuenta" className="font-semibold text-primary underline">
                  {tr("Baja de cuenta", "Delete account")}
                </Link>{" "}
                {tr("o escribiendo a ", "or by emailing ")}
                <a href={`mailto:${LEGAL_CONFIG.email}`} className="text-primary underline">
                  {LEGAL_CONFIG.email}
                </a>
                .
              </p>
            </section>
          </div>
        </article>
      </main>

      <LegalFooter />
    </div>
  );
}
