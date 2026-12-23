"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";
import { useI18n } from "@/lib/i18n";

export default function AvisoLegalPage() {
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
              <Scale className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                {tr("Aviso Legal", "Legal Notice")}
              </h1>
              <p className="text-xs text-on-surface-variant">
                {tr(
                  "Ley 34/2002, de 11 de julio, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE)",
                  "Spanish Law 34/2002 on Information Society Services and Electronic Commerce (LSSI-CE)"
                )}
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("1. Datos identificativos del titular", "1. Owner Information")}
              </h2>
              <p>
                {tr(
                  "En cumplimiento del artículo 10 de la Ley 34/2002 (LSSI-CE), se ponen a disposición de los usuarios los datos identificativos del titular de ",
                  "In accordance with Article 10 of Law 34/2002 (LSSI-CE), the owner information for "
                )}
                <strong className="text-on-surface">{LEGAL_CONFIG.brandName}</strong>:
              </p>
              <ul className="space-y-1 rounded-2xl bg-surface-low p-4 text-xs sm:text-sm">
                <li>
                  <strong className="text-on-surface">{tr("Titular:", "Owner:")}</strong>{" "}
                  {LEGAL_CONFIG.ownerName}
                </li>
                <li>
                  <strong className="text-on-surface">{tr("Domicilio:", "Address:")}</strong>{" "}
                  {LEGAL_CONFIG.address}
                </li>
                <li>
                  <strong className="text-on-surface">{tr("Correo de contacto:", "Contact email:")}</strong>{" "}
                  <a href={`mailto:${LEGAL_CONFIG.email}`} className="text-primary underline">
                    {LEGAL_CONFIG.email}
                  </a>
                </li>
                <li>
                  <strong className="text-on-surface">{tr("Aplicación Android:", "Android App:")}</strong>{" "}
                  <span className="font-mono">{LEGAL_CONFIG.androidPackageName}</span>
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("2. Objeto y ámbito de aplicación", "2. Purpose and Scope")}
              </h2>
              <p>
                {tr(
                  "Nutrievolution es una aplicación personal para el seguimiento de calorías, macronutrientes, hidratación, progreso corporal y análisis orientativo de platos asistido por inteligencia artificial.",
                  "Nutrievolution is a personal app for tracking calories, macronutrients, hydration, body progress, and AI-assisted meal estimation."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("3. Propiedad intelectual e industrial", "3. Intellectual Property")}
              </h2>
              <p>
                {tr(
                  "El código fuente, diseño, logotipos, textos y elementos gráficos de Nutrievolution son propiedad de su titular o cuentan con licencia de uso. Queda prohibida su reproducción no autorizada.",
                  "The source code, design, logos, copy, and visual assets of Nutrievolution belong to their owner or are licensed for use. Unauthorized reproduction is prohibited."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("4. Aviso sanitario y limitación de responsabilidad", "4. Health Disclaimer")}
              </h2>
              <p>
                {tr(
                  "Los cálculos metabólicos, nutricionales y estimaciones por IA son estrictamente orientativos y no sustituyen el diagnóstico ni el tratamiento de un médico o dietista-nutricionista colegiado.",
                  "Metabolic calculations, nutrition values, and AI estimates are strictly informational and do not replace diagnosis or advice from a licensed physician or dietitian."
                )}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                {tr("5. Legislación aplicable y jurisdicción", "5. Governing Law")}
              </h2>
              <p>
                {tr(
                  "Este aviso legal se rige por la legislación española y europea vigente. Para cualquier consulta puedes escribirnos a ",
                  "This legal notice is governed by applicable Spanish and European law. For any inquiry, contact us at "
                )}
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
