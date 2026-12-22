import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";

export const metadata: Metadata = {
  title: "Términos y Condiciones de Uso",
  description:
    "Condiciones generales de uso, aviso médico y condiciones de suscripción de Nutrievolution PRO.",
};

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="mobile-safe-top sticky top-0 z-30 border-b border-outline-variant/70 bg-surface-lowest/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/diario"
            className="inline-flex items-center gap-2 text-xs font-semibold text-primary hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a Nutrievolution
          </Link>
          <span className="text-xs text-outline">
            Actualizado: {LEGAL_CONFIG.lastUpdated}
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
                Términos y Condiciones de Uso
              </h1>
              <p className="text-xs text-on-surface-variant">
                Condiciones de acceso, aviso sanitario y suscripciones
                Nutrievolution PRO
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-tertiary/25 bg-tertiary-container/45 p-4 text-xs leading-relaxed text-on-tertiary-container sm:text-sm">
            <strong>Aviso médico importante:</strong> {LEGAL_CONFIG.brandName}{" "}
            es una aplicación de bienestar y seguimiento nutricional personal.{" "}
            <strong>
              No es un dispositivo médico ni sustituye el criterio de un médico
              o dietista-nutricionista colegiado.
            </strong>{" "}
            Las estimaciones de calorías, macros y análisis con IA son
            orientativas.
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                1. Aceptación y requisitos de uso
              </h2>
              <p>
                El uso de {LEGAL_CONFIG.brandName}, titularidad de{" "}
                {LEGAL_CONFIG.ownerName} ({LEGAL_CONFIG.address}), implica la
                aceptación de estos Términos. La aplicación está destinada a
                personas mayores de 16 años (o con autorización de su tutor
                legal cuando la normativa aplicable así lo exija).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                2. Plan Gratis y suscripción Nutrievolution PRO
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-on-surface">Plan Gratis:</strong>{" "}
                  Acceso completo al diario nutricional, base de alimentos
                  españoles, escáner de códigos de barras, hidratación, peso,
                  gráficas de evolución y hasta 5 análisis con IA al mes.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Nutrievolution PRO (Oferta de lanzamiento):
                  </strong>{" "}
                  <strong>3 meses gratis sin tarjeta</strong> (0 € durante 90
                  días, sin introducir ningún método de pago) y cancelación
                  gratuita en cualquier momento. Al finalizar los 90 días
                  gratuitos, volverás automáticamente al plan Gratis sin ningún
                  cobro automático; si decides continuar en PRO, el precio será
                  de <strong>1,99 €/mes</strong> (impuestos incluidos). Incluye
                  análisis de platos y etiquetas con IA ilimitados, Coach
                  Nutricional Semanal, análisis corporal IA y composición
                  Stories 9:16.
                </li>
                <li>
                  <strong className="text-on-surface">
                    Renovación y cancelación:
                  </strong>{" "}
                  Las suscripciones se renuevan automáticamente al final de cada
                  periodo salvo cancelación previa. Puedes cancelar en cualquier
                  momento sin permanencia desde el portal de facturación de
                  Stripe (en web) o desde la sección de Suscripciones de Google
                  Play (en Android). La cancelación evita el siguiente cobro y
                  mantiene el acceso PRO hasta el final del periodo ya pagado.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                3. Derecho de desistimiento
              </h2>
              <p>
                Conforme al Real Decreto Legislativo 1/2007 (Ley General para la
                Defensa de los Consumidores y Usuarios en España), dispones de
                un plazo de 14 días naturales desde la contratación inicial para
                ejercer tu derecho de desistimiento, salvo que hayas solicitado
                expresamente el inicio inmediato del contenido digital
                consumible. Para cualquier incidencia o solicitud de reembolso,
                escríbenos a{" "}
                <a
                  href={`mailto:${LEGAL_CONFIG.email}`}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  {LEGAL_CONFIG.email}
                </a>{" "}
                (en compras realizadas mediante Google Play, la gestión de
                reembolsos sigue también los mecanismos de Google Play).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                4. Uso adecuado y prohibiciones
              </h2>
              <p>
                Te comprometes a hacer un uso lícito y personal de la
                aplicación, sin automatizar peticiones masivas a los endpoints
                de IA ni intentar acceder a datos de otros usuarios. Podemos
                aplicar límites razonables de seguridad antiabuso para proteger
                la estabilidad del servicio.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                5. Baja de cuenta y eliminación de datos
              </h2>
              <p>
                Puedes dejar de usar la aplicación y solicitar la eliminación
                completa de tu cuenta y datos en cualquier momento desde{" "}
                <Link
                  href="/legal/baja-cuenta"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Baja de Cuenta y Eliminación de Datos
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
