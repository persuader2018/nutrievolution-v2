"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Cookie, Settings2 } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import { openCookieSettingsModal } from "@/components/CookieBanner";
import LegalFooter from "@/components/LegalFooter";

export default function CookiesPage() {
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

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="mobile-safe-top sticky top-0 z-30 border-b border-outline-variant/70 bg-surface-lowest/95 pt-[max(env(safe-area-inset-top,0px),14px)] backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link
            href="/diario"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary-soft px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a Nutrievolution
          </Link>
          <span className="hidden text-xs text-outline sm:inline">
            Actualizado: {LEGAL_CONFIG.lastUpdated}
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
                  Política de Cookies
                </h1>
                <p className="text-xs text-on-surface-variant">
                  Transparencia sobre cookies y almacenamiento local (LSSI-CE y
                  RGPD)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openCookieSettingsModal}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              Cambiar mi consentimiento
            </button>
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                1. Qué son las cookies y el almacenamiento local
              </h2>
              <p>
                Las cookies y tecnologías equivalentes (como{" "}
                <code className="font-mono text-xs">localStorage</code> e{" "}
                <code className="font-mono text-xs">IndexedDB</code>) son
                pequeños archivos o espacios de memoria en tu navegador que
                permiten que {LEGAL_CONFIG.brandName} guarde tu diario
                nutricional de forma privada en tu dispositivo, mantenga tu
                sesión activa si te registras y recuerde tus preferencias.
              </p>
              <p>
                <strong className="text-on-surface">
                  Nutrievolution no instala cookies publicitarias ni redes de
                  seguimiento de terceros.
                </strong>
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-on-surface">
                2. Inventario de cookies y almacenamiento utilizado
              </h2>

              <div className="overflow-x-auto rounded-2xl border border-outline-variant/70">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead className="bg-surface-low text-on-surface">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Nombre</th>
                      <th className="px-4 py-3 font-semibold">Tipo</th>
                      <th className="px-4 py-3 font-semibold">Finalidad</th>
                      <th className="px-4 py-3 font-semibold">Duración</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    <tr>
                      <td className="px-4 py-3 font-mono text-[11px] text-on-surface">
                        nutrievolution_meta_v3
                      </td>
                      <td className="px-4 py-3">Técnica (localStorage)</td>
                      <td className="px-4 py-3">
                        Guarda tu perfil metabólico, metas, favoritos y contador
                        local de uso IA.
                      </td>
                      <td className="px-4 py-3">Persistente (hasta borrado)</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[11px] text-on-surface">
                        nutrievolution-db
                      </td>
                      <td className="px-4 py-3">Técnica (IndexedDB)</td>
                      <td className="px-4 py-3">
                        Almacena en tu dispositivo tu diario de comidas,
                        hidratación, recetas y fotos de progreso.
                      </td>
                      <td className="px-4 py-3">Persistente (hasta borrado)</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[11px] text-on-surface">
                        nutrievolution_cookie_consent_v1
                      </td>
                      <td className="px-4 py-3">Técnica (localStorage)</td>
                      <td className="px-4 py-3">
                        Registra tu elección sobre cookies para no volver a
                        mostrar el aviso en cada visita.
                      </td>
                      <td className="px-4 py-3">Hasta cambio o borrado</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[11px] text-on-surface">
                        sb-*-auth-token
                      </td>
                      <td className="px-4 py-3">
                        Técnica (Supabase, opcional)
                      </td>
                      <td className="px-4 py-3">
                        Mantiene tu sesión iniciada solo si decides crear cuenta
                        en la nube.
                      </td>
                      <td className="px-4 py-3">Sesión / hasta cierre</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                3. Cómo gestionar o revocar tu consentimiento
              </h2>
              <p>
                Puedes modificar tus preferencias en cualquier momento pulsando
                el botón{" "}
                <button
                  type="button"
                  onClick={openCookieSettingsModal}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Configurar cookies
                </button>{" "}
                o desde la configuración de privacidad de tu navegador (Chrome,
                Safari, Firefox o Edge). Ten en cuenta que borrar el
                almacenamiento local del navegador eliminará los registros no
                respaldados si usas la app en modo local; te recomendamos
                descargar periódicamente una copia JSON desde{" "}
                <Link
                  href="/cuenta"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Cuenta
                </Link>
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
