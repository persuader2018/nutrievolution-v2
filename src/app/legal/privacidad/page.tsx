"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";

export default function PrivacidadPage() {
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
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                {tr("Política de Privacidad", "Privacy Policy")}
              </h1>
              <p className="text-xs text-on-surface-variant">
                {tr(
                  "Reglamento (UE) 2016/679 (RGPD) y Ley Orgánica 3/2018 (LOPDGDD)",
                  "Regulation (EU) 2016/679 (GDPR) and Spanish Data Protection Law"
                )}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-primary-soft/60 p-4 text-xs leading-relaxed text-on-primary-soft sm:text-sm">
            <strong>{tr("Resumen claro:", "Plain summary:")}</strong>{" "}
            {tr(
              "Nutrievolution funciona bajo un enfoque local-first. Tus fotos corporales se guardan únicamente en tu dispositivo. Si creas cuenta, tu diario y preferencias se sincronizan de forma cifrada en la nube. Nunca vendemos tus datos ni mostramos publicidad personalizada.",
              "Nutrievolution is local-first. Your body progress photos stay strictly on your device. When signed in, your diary and preferences sync securely to the cloud. We never sell your data or run personalized ads."
            )}
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("1. Responsable del tratamiento", "1. Data Controller")}
              </h2>
              <ul className="space-y-1 rounded-2xl bg-surface-low p-4 text-xs sm:text-sm">
                <li>
                  <strong className="text-on-surface">{tr("Responsable:", "Controller:")}</strong>{" "}
                  {LEGAL_CONFIG.ownerName}
                </li>
                <li>
                  <strong className="text-on-surface">{tr("Dirección:", "Address:")}</strong>{" "}
                  {LEGAL_CONFIG.address}
                </li>
                <li>
                  <strong className="text-on-surface">{tr("Contacto RGPD:", "Privacy contact:")}</strong>{" "}
                  <a href={`mailto:${LEGAL_CONFIG.email}`} className="text-primary underline">
                    {LEGAL_CONFIG.email}
                  </a>
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("2. Datos tratados y finalidad", "2. Data Processed and Purpose")}
              </h2>
              <p>
                {tr(
                  "Tratamos los datos nutricionales (comidas, agua, metas), datos físicos que decidas registrar (peso, % grasa), tu correo electrónico (o cuenta de Google si eliges iniciar sesión con Google) para sincronizar tu diario y gestionar tu plan Nutrievolution PRO, así como las imágenes que envíes puntualmente a los módulos de IA para estimar calorías o evolución física.",
                  "We process your nutrition logs (meals, water, goals), optional body metrics (weight, body fat %), your email (or Google account if you sign in with Google) to sync your diary and manage Nutrievolution PRO, and any images you explicitly submit to AI features for meal or physique analysis."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("3. Encargados y proveedores tecnológicos", "3. Service Providers")}
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-on-surface">Supabase:</strong>{" "}
                  {tr(
                    "autenticación (correo y Google OAuth) y copia sincronizada de tu diario.",
                    "authentication (email and Google OAuth) and encrypted cloud diary sync."
                  )}
                </li>
                <li>
                  <strong className="text-on-surface">Google Gemini API:</strong>{" "}
                  {tr(
                    "procesamiento puntual de texto o fotos enviadas por ti para calcular macros, consejos del Coach Semanal o análisis físico.",
                    "on-demand processing of text or photos you submit to estimate macros, Weekly Coach tips, or physique insights."
                  )}
                </li>
                <li>
                  <strong className="text-on-surface">Google Play Billing:</strong>{" "}
                  {tr(
                    "gestión segura de suscripciones PRO en Android. Nutrievolution nunca almacena datos de tu tarjeta bancaria.",
                    "secure PRO subscription billing on Android. Nutrievolution never stores your payment card details."
                  )}
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("4. Derechos ARSOPOL y baja de cuenta", "4. Your Rights & Account Deletion")}
              </h2>
              <p>
                {tr(
                  "Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a ",
                  "You can exercise your GDPR rights (access, rectification, erasure, objection, restriction, and portability) by emailing "
                )}
                <a href={`mailto:${LEGAL_CONFIG.email}`} className="text-primary underline">
                  {LEGAL_CONFIG.email}
                </a>
                {tr(
                  " o eliminar tu cuenta y todos tus datos de inmediato desde nuestra página pública de ",
                  " or permanently delete your account and all data immediately from our public "
                )}
                <Link href="/legal/baja-cuenta" className="font-semibold text-primary underline">
                  {tr("Baja de cuenta", "Delete account")}
                </Link>{" "}
                {tr(
                  ". También puedes reclamar ante la Agencia Española de Protección de Datos (AEPD).",
                  "page. You may also lodge a complaint with your supervisory data protection authority (AEPD in Spain)."
                )}
              </p>
            </section>
          </div>
        </article>
      </main>

      <LegalFooter />
    </div>
  );
}
