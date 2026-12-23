"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Cookie, Settings2 } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import { openCookieSettingsModal } from "@/components/CookieBanner";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";

export default function CookiesPage() {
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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Cookie className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                  {tr("Política de Cookies", "Cookie Policy")}
                </h1>
                <p className="text-xs text-on-surface-variant">
                  {tr(
                    "Transparencia sobre cookies y almacenamiento local (LSSI-CE y RGPD)",
                    "Transparency on cookies and local storage (GDPR & ePrivacy)"
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openCookieSettingsModal}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              {tr("Cambiar mi consentimiento", "Change consent")}
            </button>
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr(
                  "1. Qué son las cookies y el almacenamiento local",
                  "1. What are cookies and local storage"
                )}
              </h2>
              <p>
                {tr(
                  "Nutrievolution utiliza almacenamiento local del dispositivo para guardar tu diario nutricional, idioma, metas y sesión sin depender de cookies publicitarias ni rastreadores de terceros.",
                  "Nutrievolution uses local device storage to keep your nutrition diary, language, goals, and session without relying on advertising cookies or third-party trackers."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("2. Tipos que utilizamos", "2. Categories we use")}
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-on-surface">
                    {tr("Técnicas necesarias:", "Strictly necessary:")}
                  </strong>{" "}
                  {tr(
                    "imprescindibles para guardar tu diario en este dispositivo, mantener tu sesión y recordar tu elección de cookies.",
                    "essential to store your diary locally, maintain your login session, and remember your cookie settings."
                  )}
                </li>
                <li>
                  <strong className="text-on-surface">
                    {tr("Preferencias:", "Preferences:")}
                  </strong>{" "}
                  {tr(
                    "recuerdan tu idioma seleccionado (ES/EN), unidades y filtros habituales.",
                    "remember your chosen language (ES/EN), units, and recent filters."
                  )}
                </li>
                <li>
                  <strong className="text-on-surface">
                    {tr("Publicidad y rastreo:", "Advertising & tracking:")}
                  </strong>{" "}
                  {tr(
                    "NO utilizamos cookies publicitarias ni de seguimiento entre sitios.",
                    "We do NOT use advertising or cross-site tracking cookies."
                  )}
                </li>
              </ul>
            </section>
          </div>
        </article>
      </main>

      <LegalFooter />
    </div>
  );
}
