import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import LegalFooter from "@/components/LegalFooter";

export const metadata: Metadata = {
  title: "Aviso Legal",
  description:
    "Información legal y datos identificativos del titular de Nutrievolution conforme a la Ley 34/2002 (LSSI-CE).",
};

export default function AvisoLegalPage() {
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
              <Scale className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
                Aviso Legal
              </h1>
              <p className="text-xs text-on-surface-variant">
                Ley 34/2002, de 11 de julio, de Servicios de la Sociedad de la
                Información y de Comercio Electrónico (LSSI-CE)
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-on-surface-variant">
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                1. Datos identificativos del titular
              </h2>
              <p>
                En cumplimiento del artículo 10 de la Ley 34/2002 (LSSI-CE), se
                pone a disposición de los usuarios la información general del
                titular de la aplicación web y aplicación móvil PWA/TWA{" "}
                <strong className="text-on-surface">
                  {LEGAL_CONFIG.brandName}
                </strong>
                :
              </p>
              <ul className="mt-2 space-y-1.5 rounded-2xl bg-surface-low p-4 text-xs sm:text-sm">
                <li>
                  <strong className="text-on-surface">Titular:</strong>{" "}
                  {LEGAL_CONFIG.ownerName}
                </li>
                <li>
                  <strong className="text-on-surface">Domicilio:</strong>{" "}
                  {LEGAL_CONFIG.address}
                </li>
                <li>
                  <strong className="text-on-surface">
                    Correo electrónico de contacto:
                  </strong>{" "}
                  <a
                    href={`mailto:${LEGAL_CONFIG.email}`}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    {LEGAL_CONFIG.email}
                  </a>
                </li>
                <li>
                  <strong className="text-on-surface">Sitio web:</strong>{" "}
                  {LEGAL_CONFIG.appUrl}
                </li>
                <li>
                  <strong className="text-on-surface">
                    Identificador Android (TWA):
                  </strong>{" "}
                  <code className="font-mono text-xs">
                    {LEGAL_CONFIG.androidPackageName}
                  </code>
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                2. Objeto y ámbito de aplicación
              </h2>
              <p>
                {LEGAL_CONFIG.brandName} es una herramienta digital de apoyo al
                seguimiento nutricional personal, control de calorías,
                macronutrientes, hidratación y evolución corporal, con funciones
                opcionales asistidas por inteligencia artificial. El acceso y
                uso de la aplicación atribuye la condición de usuario e implica
                la aceptación plena de este Aviso Legal y de nuestras{" "}
                <Link
                  href="/legal/terminos"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Condiciones de Uso
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                3. Propiedad intelectual e industrial
              </h2>
              <p>
                Todos los contenidos, diseño visual, código fuente, logotipos,
                iconografía, textos y estructura de {LEGAL_CONFIG.brandName} son
                propiedad de {LEGAL_CONFIG.ownerName} o se utilizan bajo
                licencia válida, quedando protegidos por la normativa española y
                europea de propiedad intelectual e industrial. Queda prohibida
                su reproducción, distribución o transformación con fines
                comerciales sin autorización expresa y por escrito del titular.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                4. Exclusión de responsabilidad sanitaria y técnica
              </h2>
              <p>
                La información nutricional, los cálculos metabólicos y las
                estimaciones generadas mediante inteligencia artificial tienen
                carácter estrictamente orientativo e informativo.{" "}
                <strong className="text-on-surface">
                  En ningún caso constituyen consejo médico, diagnóstico clínico
                  ni prescripción dietética profesional.
                </strong>{" "}
                Ante cualquier patología, trastorno de la conducta alimentaria,
                embarazo o necesidad clínica, consulta siempre con un médico o
                dietista-nutricionista colegiado.
              </p>
              <p>
                El titular no garantiza la disponibilidad ininterrumpida de
                servicios externos de terceros (como Open Food Facts, modelos de
                IA o pasarelas de pago), aunque aplica medidas técnicas
                razonables para mantener la continuidad y seguridad del
                servicio.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-on-surface">
                5. Legislación aplicable y jurisdicción
              </h2>
              <p>
                El presente Aviso Legal se rige íntegramente por la legislación
                española. Para cualquier controversia que pudiera derivarse del
                acceso o uso de la aplicación, las partes se someten a los
                Juzgados y Tribunales que correspondan conforme a la normativa
                vigente de defensa de consumidores y usuarios en España.
              </p>
            </section>
          </div>
        </article>
      </main>

      <LegalFooter />
    </div>
  );
}
