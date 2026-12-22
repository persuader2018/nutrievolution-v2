import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";

export const metadata: Metadata = {
  title: "Política de Privacidad",
  description:
    "Política de Privacidad y Protección de Datos (RGPD y LOPDGDD) de Nutrievolution.",
};

export default function PrivacidadPage() {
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
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                Política de Privacidad
              </h1>
              <p className="text-xs text-on-surface-variant">
                Reglamento (UE) 2016/679 (RGPD) y Ley Orgánica 3/2018 (LOPDGDD)
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-primary-soft/60 p-4 text-xs leading-relaxed text-on-primary-soft sm:text-sm">
            <strong>Resumen claro:</strong> Nutrievolution funciona bajo un
            enfoque <strong>local-first</strong>. Tus comidas, peso, medidas y
            fotografías corporales se guardan prioritariamente en tu propio
            dispositivo. No vendemos tus datos ni mostramos publicidad basada en
            tu perfil nutricional.
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                1. Responsable del tratamiento
              </h2>
              <ul className="space-y-1 rounded-2xl bg-surface-low p-4 text-xs sm:text-sm">
                <li>
                  <strong className="text-on-surface">Responsable:</strong>{" "}
                  {LEGAL_CONFIG.ownerName}
                </li>
                <li>
                  <strong className="text-on-surface">Dirección postal:</strong>{" "}
                  {LEGAL_CONFIG.address}
                </li>
                <li>
                  <strong className="text-on-surface">
                    Correo para derechos de privacidad:
                  </strong>{" "}
                  <a
                    href={`mailto:${LEGAL_CONFIG.email}`}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    {LEGAL_CONFIG.email}
                  </a>
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                2. Qué datos tratamos y dónde se almacenan
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-on-surface">
                    Modo local (sin cuenta):
                  </strong>{" "}
                  Perfil metabólico (edad, sexo, altura, peso, nivel de
                  actividad), diario de comidas, hidratación, recetas guardadas
                  y fotos corporales de progreso. Se almacenan exclusivamente en
                  el navegador de tu dispositivo (IndexedDB y localStorage).
                </li>
                <li>
                  <strong className="text-on-surface">
                    Cuenta opcional en la nube (Supabase):
                  </strong>{" "}
                  Si creas una cuenta voluntariamente, tratamos tu correo
                  electrónico, identificador de usuario y los registros que
                  decidas sincronizar, protegidos mediante aislamiento estricto
                  por usuario (Row Level Security).
                </li>
                <li>
                  <strong className="text-on-surface">
                    Datos relativos a la salud y fotos corporales:
                  </strong>{" "}
                  El peso, porcentaje de grasa corporal y fotografías de
                  progreso son datos de especial sensibilidad (art. 9 RGPD). Solo
                  se tratan con tu consentimiento explícito al introducirlos
                  voluntariamente y nunca se utilizan con fines comerciales ni
                  publicitarios.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                3. Finalidad y base jurídica del tratamiento
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-on-surface">
                    Prestación del servicio (art. 6.1.b RGPD):
                  </strong>{" "}
                  Calcular metas metabólicas, registrar tu diario nutricional,
                  generar gráficas de evolución y gestionar tu suscripción PRO.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Consentimiento explícito (art. 6.1.a y 9.2.a RGPD):
                  </strong>{" "}
                  Registro voluntario de métricas corporales, fotografías de
                  progreso y envío puntual de imágenes o texto al analizador de
                  IA.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Obligaciones legales (art. 6.1.c RGPD):
                  </strong>{" "}
                  Facturación y obligaciones fiscales derivadas de suscripciones
                  de pago.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                4. Tratamiento con Inteligencia Artificial (Google Gemini)
              </h2>
              <p>
                Cuando utilizas voluntariamente el Analizador de Platos, el
                Lector de Etiquetas, el registro en lenguaje natural o el Coach
                Semanal, la imagen del plato o el texto introducido se envía de
                forma segura a través de nuestro servidor a la API de Google
                Gemini únicamente para devolverte la estimación nutricional
                solicitada.
              </p>
              <p>
                <strong className="text-on-surface">
                  Tus fotografías corporales de progreso nunca se envían a la IA
                </strong>
                , salvo que decidas expresamente subir una foto en el módulo de
                análisis.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                5. Encargados del tratamiento y pagos
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-on-surface">Vercel Inc.:</strong>{" "}
                  Alojamiento web y funciones serverless.
                </li>
                <li>
                  <strong className="text-on-surface">Supabase Inc.:</strong>{" "}
                  Autenticación y almacenamiento sincronizado opcional.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Google LLC (Gemini API):
                  </strong>{" "}
                  Procesamiento bajo demanda de consultas de análisis
                  nutricional.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Stripe Payments Europe Ltd. y Google Play Billing:
                  </strong>{" "}
                  Gestión de cobros de Nutrievolution PRO. Nutrievolution nunca
                  almacena los datos completos de tu tarjeta bancaria.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                6. Plazo de conservación
              </h2>
              <p>
                Los datos locales permanecen en tu dispositivo hasta que los
                borres desde la app o limpies el almacenamiento del navegador.
                Los datos sincronizados en la nube se conservan mientras
                mantengas tu cuenta activa y se eliminan de forma irreversible
                en un plazo máximo de 30 días tras solicitar la baja (y de forma
                inmediata al usar la opción de borrado automático). Los datos de
                facturación se conservan durante los plazos legalmente exigidos
                por la normativa tributaria española.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                7. Derechos ARSOPOL y eliminación de cuenta
              </h2>
              <p>
                Puedes ejercer en cualquier momento tus derechos de{" "}
                <strong className="text-on-surface">
                  Acceso, Rectificación, Supresión, Oposición, Portabilidad y
                  Limitación del tratamiento
                </strong>{" "}
                escribiendo a{" "}
                <a
                  href={`mailto:${LEGAL_CONFIG.email}`}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  {LEGAL_CONFIG.email}
                </a>{" "}
                o utilizando directamente nuestra herramienta pública de{" "}
                <Link
                  href="/legal/baja-cuenta"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Baja de Cuenta y Eliminación de Datos
                </Link>
                .
              </p>
              <p>
                Si consideras que el tratamiento no se ajusta a la normativa
                vigente, tienes derecho a presentar una reclamación ante la{" "}
                <strong className="text-on-surface">
                  Agencia Española de Protección de Datos (AEPD)
                </strong>{" "}
                en{" "}
                <a
                  href="https://www.aepd.es"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  www.aepd.es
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
