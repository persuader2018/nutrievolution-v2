import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  BookOpen,
  TrendingUp,
  ShieldCheck,
  ScanBarcode,
  Check,
  Droplets,
} from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--on-background)]">
      {/* Barra superior minimalista */}
      <header className="sticky top-0 z-30 border-b border-[var(--outline-variant)]/80 bg-[var(--background)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.svg"
              alt="Nutrievolution"
              className="h-9 w-9 rounded-xl"
            />
            <span className="font-display text-[19px] font-bold tracking-tight text-[var(--on-surface)]">
              Nutrievolution
            </span>
          </Link>

          <nav
            aria-label="Navegación rápida"
            className="hidden items-center gap-6 text-[14px] font-semibold text-[var(--on-surface-variant)] md:flex"
          >
            <Link
              href="/diario"
              className="transition-colors hover:text-[var(--primary)]"
            >
              Diario
            </Link>
            <Link
              href="/ia-premium"
              className="transition-colors hover:text-[var(--primary)]"
            >
              IA Premium
            </Link>
            <Link
              href="/evolucion"
              className="transition-colors hover:text-[var(--primary)]"
            >
              Evolución
            </Link>
            <Link
              href="/cuenta"
              className="transition-colors hover:text-[var(--primary)]"
            >
              Cuenta
            </Link>
          </nav>

          <Link
            href="/diario"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-[14px] font-semibold text-[var(--on-primary)] transition-all duration-150 hover:bg-[var(--primary-container)] active:scale-[0.98]"
          >
            <span>Abrir diario</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main>
        {/* Hero principal (Desktop Split + Mobile Editorial) */}
        <section className="mx-auto max-w-[1200px] px-5 pb-16 pt-8 sm:px-6 lg:px-8 lg:pb-24 lg:pt-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Columna izquierda: copy + CTAs */}
            <div className="animate-fade-up space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--secondary-container)] bg-[var(--primary-soft)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--on-primary-soft)]">
                <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                <span>Privacidad local-first · Sin cuenta obligatoria</span>
              </div>

              <h1 className="font-display text-[32px] font-bold leading-[1.12] tracking-[-0.02em] text-[var(--on-surface)] sm:text-[42px] lg:text-[48px]">
                Tu nutrición diaria, clara y sin esfuerzo.
              </h1>

              <p className="max-w-[540px] text-[16px] leading-relaxed text-[var(--on-surface-variant)] sm:text-[17px]">
                Registra tus comidas en segundos con más de 285 alimentos
                españoles, escáner de código de barras y análisis de platos por
                IA. Todo en una interfaz serena pensada para tu día a día.
              </p>

              {/* 3 pills destacados en móvil/escritorio */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 py-1.5 text-[12px] font-semibold text-[var(--on-surface)]">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Diario y macros precisos
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 py-1.5 text-[12px] font-semibold text-[var(--on-surface)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Foto, voz/texto y etiquetas IA
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 py-1.5 text-[12px] font-semibold text-[var(--on-surface)]">
                  <TrendingUp className="h-3.5 w-3.5 text-[var(--macro-protein)]" />
                  Gráficas y evolución real
                </span>
              </div>

              {/* Acciones principales */}
              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                <Link
                  href="/diario"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-[15px] font-semibold text-[var(--on-primary)] shadow-botanical transition-all duration-150 hover:bg-[var(--primary-container)] active:scale-[0.98]"
                >
                  <span>Abrir diario nutricional</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/ia-premium"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-6 py-3 text-[15px] font-semibold text-[var(--on-surface)] transition-all duration-150 hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/50 active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                  <span>Analizar plato con IA</span>
                </Link>
              </div>
            </div>

            {/* Columna derecha: collage fotográfico + anillo SVG animado */}
            <div className="relative lg:col-span-6">
              <div className="relative overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] shadow-botanical-elevated">
                <img
                  src="/images/hero-mediterranean.png"
                  alt="Mesa mediterránea con ingredientes frescos y equilibrados"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181D1A]/30 via-transparent to-transparent" />
              </div>

              {/* Tarjeta flotante de anillo calórico + plato analizado */}
              <div className="animate-float-soft mt-4 flex items-center gap-4 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]/96 p-4 shadow-botanical-elevated backdrop-blur-md sm:absolute sm:-bottom-6 sm:left-6 sm:mt-0 sm:max-w-[360px]">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <svg
                    viewBox="0 0 100 100"
                    className="h-16 w-16 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="var(--surface-container-high)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray="264"
                      style={
                        {
                          "--ring-circumference": "264",
                          "--ring-offset": "66",
                        } as React.CSSProperties
                      }
                      className="animate-ring-draw"
                    />
                  </svg>
                  <span className="absolute font-mono text-[13px] font-semibold text-[var(--primary)] tabular-nums">
                    75%
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <img
                      src="/images/dish-salmon-bowl.png"
                      alt="Bol de salmón, quinoa y aguacate"
                      className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-[14px] font-bold text-[var(--on-surface)]">
                        Bol de salmón y quinoa
                      </p>
                      <p className="font-mono text-[12px] text-[var(--on-surface-variant)] tabular-nums">
                        645 kcal · 43g P · 50g C · 29g G
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Beneficios clave */}
        <section className="border-y border-[var(--outline-variant)]/70 bg-[var(--surface-container-low)] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-[26px] font-bold tracking-tight text-[var(--on-surface)] sm:text-[32px]">
                Precisión nutricional diseñada para usarse todos los días
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--on-surface-variant)]">
                Sin pantallas recargadas ni formularios interminables. Cada
                herramienta responde al instante y respeta tu privacidad.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <article className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-botanical transition-transform duration-150 hover:-translate-y-0.5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <ScanBarcode className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-[18px] font-bold text-[var(--on-surface)]">
                  Base española y escáner EAN
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                  Más de 285 alimentos habituales en España, búsqueda online en
                  Open Food Facts, escáner de código de barras y recetas
                  frecuentes en un toque.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-botanical transition-transform duration-150 hover:-translate-y-0.5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-container)] text-[var(--accent)]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-[18px] font-bold text-[var(--on-surface)]">
                  IA multimodal para tus platos
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                  Fotografía tu plato, escribe lo que has comido en lenguaje
                  natural o escanea una etiqueta nutricional para ajustar gramos
                  y guardar al instante.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-botanical transition-transform duration-150 hover:-translate-y-0.5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--tertiary-container)] text-[var(--tertiary)]">
                  <Droplets className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-[18px] font-bold text-[var(--on-surface)]">
                  Metas reales, agua y evolución
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                  Cálculo metabólico Mifflin-St Jeor, seguimiento de hidratación
                  y racha, gráficas claras y comparativa visual de progreso en
                  tu propio dispositivo.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Comparativa Gratis vs Nutrievolution PRO */}
        <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-[26px] font-bold tracking-tight text-[var(--on-surface)] sm:text-[32px]">
              Empieza gratis y amplía con Nutrievolution PRO
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--on-surface-variant)]">
              El diario completo es gratuito y local-first. Activa PRO cuando
              quieras análisis IA ilimitados y seguimiento avanzado.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Plan Gratis */}
            <div className="flex flex-col justify-between rounded-[20px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-7 shadow-botanical">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                  Plan Gratis
                </p>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-[36px] font-bold text-[var(--on-surface)] tabular-nums">
                    0 €
                  </span>
                  <span className="text-[14px] text-[var(--on-surface-variant)]">
                    / para siempre
                  </span>
                </div>
                <p className="mt-2 text-[14px] text-[var(--on-surface-variant)]">
                  Todo lo esencial para registrar tu alimentación a diario sin
                  crear cuenta.
                </p>

                <ul className="mt-6 space-y-3 text-[14px] text-[var(--on-surface)]">
                  {[
                    "Diario completo de calorías, proteínas, carbohidratos y grasas",
                    "Base de 285+ alimentos españoles + Open Food Facts y escáner EAN",
                    "5 análisis de plato o lenguaje natural con IA cada mes",
                    "Metas metabólicas Mifflin-St Jeor, hidratación y racha",
                    "Gráficas de evolución y copia de seguridad JSON local",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/diario"
                className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-5 py-2.5 text-[14px] font-semibold text-[var(--on-surface)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]"
              >
                Comenzar en modo local
              </Link>
            </div>

            {/* Plan PRO */}
            <div className="flex flex-col justify-between rounded-[20px] border-2 border-[var(--primary)] bg-[var(--surface-container-lowest)] p-7 shadow-botanical-elevated">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                    Nutrievolution PRO
                  </p>
                  <span className="rounded-full bg-[var(--accent-container)] px-3 py-1 text-[11px] font-bold text-[var(--on-accent-container)]">
                    Ahorra 33% anual
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-[36px] font-bold text-[var(--on-surface)] tabular-nums">
                      4,99 €
                    </span>
                    <span className="text-[14px] text-[var(--on-surface-variant)]">
                      / mes
                    </span>
                  </div>
                  <span className="text-[13px] font-semibold text-[var(--primary)] tabular-nums">
                    o 39,99 € / año
                  </span>
                </div>

                <p className="mt-2 text-[14px] text-[var(--on-surface-variant)]">
                  Para quienes buscan rapidez total con IA ilimitada y análisis
                  semanal inteligente.
                </p>

                <ul className="mt-6 space-y-3 text-[14px] text-[var(--on-surface)]">
                  {[
                    "Análisis de platos, lenguaje natural y etiquetas IA ilimitados",
                    "Coach Nutricional Semanal con recomendaciones personalizadas",
                    "Composiciones Stories 9:16 con frase motivadora generada por IA",
                    "Sincronización opcional en la nube entre dispositivos",
                    "Cancela cuando quieras en 1 clic sin permanencia",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/cuenta"
                className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-[14px] font-semibold text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-container)]"
              >
                <span>Ver opciones de suscripción</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Pie legal completo */}
      <footer className="border-t border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-5 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <img
                src="/logo.svg"
                alt="Nutrievolution"
                className="h-7 w-7 rounded-lg"
              />
              <span className="font-display text-[16px] font-bold text-[var(--on-surface)]">
                {LEGAL_CONFIG.brandName}
              </span>
            </div>
            <p className="text-[12px] text-[var(--on-surface-variant)]">
              © {new Date().getFullYear()} {LEGAL_CONFIG.ownerName} · Información
              nutricional orientativa, no sustituye consejo médico profesional.
            </p>
          </div>

          <nav
            aria-label="Enlaces legales"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[var(--on-surface-variant)]"
          >
            <Link
              href="/legal/aviso-legal"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Aviso legal
            </Link>
            <Link
              href="/legal/privacidad"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Privacidad
            </Link>
            <Link
              href="/legal/cookies"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Cookies
            </Link>
            <Link
              href="/legal/terminos"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Términos
            </Link>
            <Link
              href="/legal/baja-cuenta"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Baja de cuenta
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
