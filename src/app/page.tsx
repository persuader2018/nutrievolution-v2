"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  ScanBarcode,
  Check,
  Droplets,
  TrendingUp,
  UserCircle2,
  UserPlus,
  Crown,
  Flame,
} from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { formatDateKey, useNutritionStore } from "@/lib/store";
import { sumMealEntries } from "@/lib/metabolic";
import { useI18n } from "@/lib/i18n";

const MEAL_SHOWCASE = [
  {
    key: "desayuno",
    titleEs: "Desayuno",
    titleEn: "Breakfast",
    subtitleEs: "Energía limpia para empezar",
    subtitleEn: "Clean energy to start the day",
    kcal: "435 kcal",
    image: "/images/meal-desayuno.png",
  },
  {
    key: "almuerzo",
    titleEs: "Almuerzo",
    titleEn: "Lunch",
    subtitleEs: "Proteína y equilibrio mediterráneo",
    subtitleEn: "Protein & balanced nutrition",
    kcal: "645 kcal",
    image: "/images/meal-almuerzo.png",
  },
  {
    key: "cena",
    titleEs: "Cena",
    titleEn: "Dinner",
    subtitleEs: "Ligera, saciante y reparadora",
    subtitleEn: "Light, filling and restorative",
    kcal: "510 kcal",
    image: "/images/meal-cena.png",
  },
  {
    key: "otros",
    titleEs: "Tentempié",
    titleEn: "Snacks",
    subtitleEs: "Snacks reales entre horas",
    subtitleEn: "Real food between meals",
    kcal: "260 kcal",
    image: "/images/meal-snack.png",
  },
];

export default function HomePage() {
  const isNativeApp = useIsNativeAndroidApp();
  const { locale, setLocale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const {
    hydrated,
    cloudUserEmail,
    cloudUserId,
    profile,
    goals,
    subscription,
    streak,
    getDailyLog,
  } = useNutritionStore();

  const todayKey = formatDateKey(new Date());
  const todayLog = getDailyLog(todayKey);
  const todayTotals = useMemo(
    () => sumMealEntries(todayLog.meals),
    [todayLog.meals]
  );

  const realKcalPct = Math.min(
    100,
    Math.round((todayTotals.calories / Math.max(1, goals.calories)) * 100)
  );
  const realRingOffset = Math.round(
    264 * (1 - Math.min(1, todayTotals.calories / Math.max(1, goals.calories)))
  );

  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const [nowMs] = useState(() => Date.now());

  const trialDaysLeft = useMemo(() => {
    if (!subscription.trialEndsAt) return null;
    const diff = new Date(subscription.trialEndsAt).getTime() - nowMs;
    if (!Number.isFinite(diff) || diff <= 0) return 0;
    return Math.ceil(diff / 86400000);
  }, [subscription.trialEndsAt, nowMs]);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--on-background)]">
      {/* HERO A PANTALLA COMPLETA CON FOTO EDITORIAL */}
      <section className="relative min-h-[92vh] overflow-hidden bg-[#00291B] text-white">
        <img
          src="/images/hero-mediterranean.png"
          alt={tr(
            "Mesa mediterránea con ingredientes frescos y equilibrados",
            "Mediterranean table with fresh balanced ingredients"
          )}
          className="absolute inset-0 h-full w-full scale-[1.02] object-cover object-center"
        />
        <div className="hero-scrim absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#002216]/90 via-[#003120]/70 to-[#002216]/45" />

        <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-56 w-56 text-white/12" />

        {/* Navegación superior translúcida con safe-area */}
        <header className="mobile-safe-top relative z-20 mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-4 py-4 sm:gap-3 sm:px-6 sm:py-5 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <img
              src="/logo.svg"
              alt="Nutrievolution"
              className="h-8 w-8 shrink-0 rounded-xl shadow-md ring-1 ring-white/25 sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <span className="block truncate font-display text-base font-semibold tracking-tight text-white sm:text-lg">
                Nutrievolution
              </span>
              <span className="hidden text-xs font-medium text-emerald-100/85 sm:block">
                {tr("Diario nutricional inteligente", "Smart nutrition diary")}
              </span>
            </div>
          </Link>

          <nav
            aria-label={tr("Navegación principal", "Main navigation")}
            className="hidden items-center gap-7 text-sm font-medium text-white/85 md:flex"
          >
            <Link href="/diario" className="transition-colors hover:text-white">
              {tr("Diario", "Diary")}
            </Link>
            <Link
              href="/diario/alimentos"
              className="transition-colors hover:text-white"
            >
              {tr("Alimentos", "Food")}
            </Link>
            <Link
              href="/ia-premium"
              className="transition-colors hover:text-white"
            >
              {tr("IA Premium", "AI Premium")}
            </Link>
            <Link
              href="/evolucion"
              className="transition-colors hover:text-white"
            >
              {tr("Evolución", "Progress")}
            </Link>
            <Link href="/cuenta" className="transition-colors hover:text-white">
              {tr("Cuenta", "Account")}
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Selector compacto ES | EN */}
            <div
              role="group"
              aria-label={tr("Idioma", "Language")}
              className="inline-flex h-9 items-center rounded-full border border-white/25 bg-white/10 p-0.5 text-xs font-bold backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => setLocale("es")}
                aria-pressed={locale === "es"}
                className={`h-7 rounded-full px-2 transition-colors sm:px-2.5 ${
                  locale === "es"
                    ? "bg-white text-[#003825]"
                    : "text-emerald-100 hover:text-white"
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                aria-pressed={locale === "en"}
                className={`h-7 rounded-full px-2 transition-colors sm:px-2.5 ${
                  locale === "en"
                    ? "bg-white text-[#003825]"
                    : "text-emerald-100 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            {!isNativeApp && (
              <Link
                href="/diario"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#003825] shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E6F4EC] active:scale-[0.98] sm:min-h-[42px] sm:gap-1.5 sm:px-5 sm:py-2 sm:text-sm"
              >
                <span className="sm:hidden">{tr("Diario", "Diary")}</span>
                <span className="hidden sm:inline">{tr("Abrir diario", "Open diary")}</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>
            )}
          </div>
        </header>

        {/* Contenido Hero */}
        <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 pb-20 pt-8 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pb-28 lg:pt-14">
          <div className="space-y-6 lg:col-span-7">
            <div className="animate-fade-up glass-dark inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>
                {tr(
                  "Privacidad local-first · Sin cuenta obligatoria",
                  "Local-first privacy · No account required"
                )}
              </span>
            </div>

            <h1 className="animate-fade-up-delay-1 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.02em] text-white sm:text-4xl lg:text-5xl">
              {tr("Tu nutrición, ", "Your nutrition, ")}
              <span className="italic text-[#C8E7D4]">
                {tr("evolucionada", "evolved")}
              </span>
              .
            </h1>

            <p className="animate-fade-up-delay-2 max-w-[560px] text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              {tr(
                "Come mejor, muévete a tu ritmo y ve resultados reales. Registra tus comidas en segundos con más de 285 alimentos base, escáner de código de barras y análisis al instante por foto o texto.",
                "Eat better, move at your own pace, and see real results. Log meals in seconds with 285+ everyday foods, barcode scanning, and instant AI analysis from a photo or a sentence."
              )}
            </p>

            <div className="animate-fade-up-delay-3 flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <Link
                href="/diario"
                className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#003825] shadow-xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E6F4EC] active:scale-[0.98]"
              >
                <span>{tr("Empezar mi diario", "Start my diary")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/ia-premium"
                className="glass-dark inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full px-7 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20 active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>{tr("Analizar plato con IA", "Analyze meal with AI")}</span>
              </Link>
            </div>
          </div>

          {/* Tarjetas flotantes efecto cristal */}
          <div className="relative space-y-4 lg:col-span-5">
            <div className="animate-float-slow glass-light rounded-[26px] p-5 text-[var(--on-surface)]">
              <div className="flex items-center gap-4">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                  <svg
                    viewBox="0 0 100 100"
                    className="h-20 w-20 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#E6E9E4"
                      strokeWidth="8"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#005036"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="264"
                      style={
                        {
                          "--ring-circumference": "264",
                          "--ring-offset": String(
                            isNativeApp && hydrated ? realRingOffset : 58
                          ),
                        } as React.CSSProperties
                      }
                      className="animate-ring-draw"
                    />
                  </svg>
                  <span className="absolute font-display text-base font-bold text-[#005036] tabular-nums">
                    {isNativeApp && hydrated ? `${realKcalPct}%` : "78%"}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                    {tr("Resumen del día", "Today's summary")}
                  </p>
                  {isNativeApp && hydrated ? (
                    <>
                      <p className="font-display text-xl font-bold leading-tight text-[var(--on-surface)] tabular-nums sm:text-2xl">
                        {todayTotals.calories}{" "}
                        <span className="text-sm font-medium text-[var(--on-surface-variant)]">
                          / {goals.calories} kcal
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs font-semibold tabular-nums">
                        <span className="rounded-full bg-[#0F766E]/12 px-2 py-0.5 text-[#0F766E]">
                          P {todayTotals.protein}g
                        </span>
                        <span className="rounded-full bg-[#B45309]/12 px-2 py-0.5 text-[#B45309]">
                          C {todayTotals.carbs}g
                        </span>
                        <span className="rounded-full bg-[#914847]/12 px-2 py-0.5 text-[#914847]">
                          {tr("G", "F")} {todayTotals.fat}g
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-xl font-bold leading-tight text-[var(--on-surface)] tabular-nums sm:text-2xl">
                        1,640{" "}
                        <span className="text-sm font-medium text-[var(--on-surface-variant)]">
                          / 2,100 kcal
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs font-semibold tabular-nums">
                        <span className="rounded-full bg-[#0F766E]/12 px-2 py-0.5 text-[#0F766E]">
                          P 128g
                        </span>
                        <span className="rounded-full bg-[#B45309]/12 px-2 py-0.5 text-[#B45309]">
                          C 162g
                        </span>
                        <span className="rounded-full bg-[#914847]/12 px-2 py-0.5 text-[#914847]">
                          {tr("G", "F")} 54g
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {isNativeApp ? (
              isLoggedIn ? (
                <Link
                  href="/cuenta"
                  className="glass-dark flex items-center gap-3.5 rounded-[22px] p-4 transition-colors hover:bg-white/15 sm:ml-8"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#C8E7D4] ring-1 ring-white/25">
                    <UserCircle2 className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${
                          isProActive
                            ? "bg-[#FDE68A] text-[#002D1E]"
                            : "bg-white/15 text-emerald-100"
                        }`}
                      >
                        {isProActive && <Crown className="h-3 w-3" />}
                        {isProActive
                          ? subscription.provider === "manual" &&
                            trialDaysLeft !== null
                            ? tr(
                                `PRO · ${trialDaysLeft}d gratis`,
                                `PRO · ${trialDaysLeft}d free`
                              )
                            : tr("PRO Activo", "PRO Active")
                          : tr("Plan Gratis", "Free Plan")}
                      </span>
                      {streak.currentStreak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-bold text-[#FDE68A] tabular-nums">
                          <Flame className="h-3 w-3" />
                          {streak.currentStreak}d
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate font-display text-base font-semibold text-white">
                      {profile.name && profile.name !== "Invitado"
                        ? profile.name
                        : cloudUserEmail}
                    </p>
                    <p className="truncate text-xs text-emerald-100/85">
                      {cloudUserEmail} ·{" "}
                      {tr("Toca para abrir Cuenta", "Tap to open Account")}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-emerald-100" />
                </Link>
              ) : (
                <Link
                  href="/cuenta"
                  className="glass-dark flex items-center gap-3.5 rounded-[22px] p-4 transition-colors hover:bg-white/15 sm:ml-8"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDE68A] text-[#002D1E] shadow-md">
                    <UserPlus className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#FDE68A]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {tr(
                          "3 meses PRO gratis sin tarjeta",
                          "3 months PRO free, no card"
                        )}
                      </span>
                    </div>
                    <p className="truncate font-display text-base font-semibold text-white">
                      {tr(
                        "Crea tu cuenta o inicia sesión",
                        "Create account or sign in"
                      )}
                    </p>
                    <p className="text-xs text-emerald-100/85">
                      {tr(
                        "Guarda tu progreso y activa todas las funciones PRO",
                        "Sync your progress and unlock all PRO features"
                      )}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#FDE68A]" />
                </Link>
              )
            ) : (
              <div className="glass-dark flex items-center gap-3.5 rounded-[22px] p-4 sm:ml-8">
                <img
                  src="/images/dish-salmon-bowl.png"
                  alt={tr(
                    "Bol de salmón, quinoa y aguacate",
                    "Salmon, quinoa and avocado bowl"
                  )}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-white/25"
                />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {tr("Detectado en 3 segundos", "Detected in 3 seconds")}
                    </span>
                  </div>
                  <p className="truncate font-display text-base font-semibold text-white">
                    {tr("Bol de salmón y quinoa", "Salmon & quinoa bowl")}
                  </p>
                  <p className="font-mono text-xs text-emerald-100/85 tabular-nums">
                    645 kcal · 43g P · 50g C · 29g {tr("G", "F")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <main>
        {/* TIRA VISUAL FOTOGRÁFICA DE LAS 4 COMIDAS DEL DÍA */}
        <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                {tr("Tu día de un vistazo", "Your day at a glance")}
              </p>
              <h2 className="mt-2 font-display text-xl font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-2xl">
                {tr("Cada comida, ", "Every meal, ")}
                <span className="italic text-[var(--primary)]">
                  {tr("organizada", "organized")}
                </span>
                {tr(" y visual", " and visual")}
              </h2>
            </div>
            <Link
              href="/diario"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline"
            >
              <span>{tr("Ver mi diario de hoy", "Open today's diary")}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {MEAL_SHOWCASE.map((meal) => (
              <Link
                key={meal.key}
                href={`/diario/alimentos?meal=${meal.key}`}
                className="card-elevated group relative overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={meal.image}
                    alt={tr(meal.titleEs, meal.titleEn)}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/80 via-[#002216]/20 to-transparent" />
                  <span className="glass-dark absolute right-3 top-3 rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                    {meal.kcal}
                  </span>
                  <div className="absolute inset-x-4 bottom-3.5 text-white">
                    <h3 className="font-display text-base font-semibold leading-tight sm:text-lg">
                      {tr(meal.titleEs, meal.titleEn)}
                    </h3>
                    <p className="mt-0.5 text-xs text-emerald-100/90">
                      {tr(meal.subtitleEs, meal.subtitleEn)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* FUNCIONES CON FOTOS REALES */}
        <section className="relative overflow-hidden border-y border-[var(--outline-variant)]/70 bg-[var(--surface-container-low)] py-16 lg:py-22">
          <BotanicalCornerOrnament className="pointer-events-none absolute -left-8 bottom-0 h-52 w-52 rotate-180 text-[var(--primary)]/8" />

          <div className="relative mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                {tr("Rápido, fácil y sin líos", "Fast, simple and effortless")}
              </p>
              <h2 className="mt-2 font-display text-xl font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-2xl">
                {tr("Haz foto a tu plato, ", "Snap your plate, ")}
                <span className="italic text-[var(--primary)]">
                  {tr("y listo", "and you're done")}
                </span>
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/dish-chicken-med.png"
                    alt={tr("Alimentos frescos", "Fresh foods")}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <ScanBarcode className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[var(--on-surface)] sm:text-lg">
                    {tr("Base de alimentos y escáner", "Food database & scanner")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--on-surface-variant)]">
                    {tr(
                      "285+ alimentos verificados, búsqueda en Open Food Facts, código de barras EAN y tus recetas frecuentes en 1 toque.",
                      "285+ verified everyday foods, Open Food Facts search, EAN barcode scanner, and one-tap favorite recipes."
                    )}
                  </p>
                </div>
              </article>

              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/dish-salmon-bowl.png"
                    alt={tr(
                      "Análisis de plato con inteligencia artificial",
                      "AI meal analysis"
                    )}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-container)] text-[var(--accent)]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[var(--on-surface)] sm:text-lg">
                    {tr("IA multimodal al instante", "Instant multimodal AI")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--on-surface-variant)]">
                    {tr(
                      "Sube una foto del plato, escribe lo que comiste en lenguaje natural o lee etiquetas nutricionales con ajuste de gramos en vivo.",
                      "Snap a meal photo, type what you ate in plain English, or scan a nutrition label with live gram adjustments."
                    )}
                  </p>
                </div>
              </article>

              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/bg-hydration.png"
                    alt={tr(
                      "Hidratación, cuerpo y evolución",
                      "Hydration, body & progress"
                    )}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--tertiary-container)] text-[var(--tertiary)]">
                    <Droplets className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[var(--on-surface)] sm:text-lg">
                    {tr(
                      "Hidratación, cuerpo y progreso",
                      "Hydration, body & progress"
                    )}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--on-surface-variant)]">
                    {tr(
                      "Metas Mifflin-St Jeor, botella interactiva de agua, racha diaria, comparador visual antes/después y gráficas claras.",
                      "Mifflin-St Jeor macro goals, interactive water bottle, daily streak, before/after photo slider, and clear charts."
                    )}
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECCIÓN NUTRIEVOLUTION PRO — 3 MESES GRATIS SIN TARJETA → 1,99 €/MES EN GOOGLE PLAY */}
        <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#00291B] via-[#003E29] to-[#005036] p-7 text-white shadow-2xl sm:p-10 lg:p-12">
            <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-60 w-60 text-white/10" />

            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3.5 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/30">
                <TrendingUp className="h-3.5 w-3.5" />
                {tr(
                  "Planes transparentes · Sin permanencia",
                  "Transparent plans · Cancel anytime"
                )}
              </span>
              <h2 className="mt-3 font-display text-xl font-semibold leading-tight sm:text-2xl">
                {tr("Empieza gratis, da el salto a ", "Start free, upgrade to ")}
                <span className="italic text-amber-200">
                  Nutrievolution PRO
                </span>
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/90">
                {tr(
                  "Tu diario nutricional completo es gratis y privado en tu dispositivo. Activa PRO para desbloquear IA ilimitada, Coach Semanal y análisis físico corporal.",
                  "Your full nutrition diary is free and private on your device. Unlock PRO for unlimited AI analysis, Weekly Coach, and physique progress insights."
                )}
              </p>
            </div>

            <div className="relative z-10 mt-9 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Plan Gratis */}
              <div className="glass-dark flex flex-col justify-between rounded-[24px] p-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                    {tr("Plan Gratis", "Free Plan")}
                  </p>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl font-bold tabular-nums sm:text-3xl">
                      0 €
                    </span>
                    <span className="text-sm text-emerald-100/80">
                      {tr("/ para siempre", "/ forever")}
                    </span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-emerald-50">
                    {(locale === "en"
                      ? [
                          "Full daily diary for meals, calories and macros",
                          "285+ everyday foods, Open Food Facts & barcode scanner",
                          "5 free AI dish or text analyses every month",
                          "Hydration, streak, Mifflin-St Jeor goals and cloud sync",
                        ]
                      : [
                          "Diario completo de comidas, calorías y macros",
                          "Base de 285+ alimentos, Open Food Facts y escáner EAN",
                          "5 análisis de plato o texto con IA cada mes",
                          "Hidratación, racha, metas Mifflin-St Jeor y nube",
                        ]
                    ).map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/diario"
                  className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  {tr("Comenzar gratis ahora", "Start free now")}
                </Link>
              </div>

              {/* Plan PRO */}
              <div className="flex flex-col justify-between rounded-[24px] border border-amber-300/40 bg-white p-7 text-[var(--on-surface)] shadow-xl">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                      Nutrievolution PRO
                    </p>
                    <span className="rounded-full bg-[var(--accent-container)] px-3 py-1 text-xs font-bold text-[var(--on-accent-container)]">
                      {tr("3 meses gratis", "3 months free")}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-display text-2xl font-bold text-[var(--on-surface)] tabular-nums sm:text-3xl">
                      0 €
                    </span>
                    <span className="text-sm font-semibold text-[var(--on-surface-variant)]">
                      {tr(
                        "los 3 primeros meses (sin tarjeta)",
                        "for the first 3 months (no card)"
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--primary)]">
                    {tr(
                      "Después 1,99 €/mes en Google Play · Cancelación gratuita en cualquier momento",
                      "Then €1.99/month on Google Play · Free cancellation anytime"
                    )}
                  </p>

                  <ul className="mt-6 space-y-3 text-sm text-[var(--on-surface)]">
                    {(locale === "en"
                      ? [
                          "Unlimited AI analyses (meal photo, natural text & labels)",
                          "Weekly AI Nutrition Coach with practical action steps",
                          "AI Physique Progress Analysis in Before/After Comparator",
                          "Stories 9:16 cards and Google Play subscription management",
                        ]
                      : [
                          "Análisis IA ilimitados (foto de plato, lenguaje natural y etiquetas)",
                          "Coach Nutricional Semanal IA con consejos prácticos a tu ritmo",
                          "Análisis Físico Corporal con IA en el Comparador Antes / Después",
                          "Tarjetas Stories 9:16 y gestión sencilla en Google Play",
                        ]
                    ).map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/cuenta"
                  className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-semibold text-white transition-all hover:bg-[var(--primary-container)]"
                >
                  <span>
                    {tr(
                      "Activar 3 meses gratis (0 €)",
                      "Activate 3 months free (€0)"
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Propósito de la app y transparencia de datos */}
        <section
          aria-labelledby="app-purpose-heading"
          className="border-t border-[var(--outline-variant)] bg-[var(--surface-container-low)]/60 py-10 sm:py-12"
        >
          <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
            <div className="rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 sm:p-8">
              <h2
                id="app-purpose-heading"
                className="font-display text-lg font-semibold text-[var(--on-surface)] sm:text-xl"
              >
                {tr(
                  "Acerca de Nutrievolution y uso de datos",
                  "About Nutrievolution & data use"
                )}
              </h2>
              <div className="mt-4 grid gap-4 text-sm leading-relaxed text-[var(--on-surface-variant)] md:grid-cols-3">
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    {tr("Objetivo de la app:", "App purpose:")}
                  </strong>{" "}
                  {tr(
                    "Nutrievolution es una aplicación web y móvil de diario nutricional para registrar comidas, calorías, macronutrientes, hidratación y seguimiento personal de hábitos de bienestar.",
                    "Nutrievolution is a web and mobile nutrition journal to track meals, calories, macronutrients, hydration, and personal wellness habits."
                  )}
                </p>
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    {tr("Acceso con Google:", "Google Sign-In:")}
                  </strong>{" "}
                  {tr(
                    "Cuando inicias sesión con Google, solicitamos únicamente permisos básicos de autenticación (openid, email y profile) para crear tu cuenta y sincronizar tu diario nutricional.",
                    "When you sign in with Google, we request only basic authentication scopes (openid, email, and profile) to identify your account and sync your nutrition journal."
                  )}
                </p>
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    {tr("Uso responsable de la IA:", "Responsible AI use:")}
                  </strong>{" "}
                  {tr(
                    "La inteligencia artificial se emplea exclusivamente para estimar valores nutricionales de alimentos y comidas y ofrecer orientación general de bienestar. Nutrievolution no genera, edita ni procesa imágenes de personas ni contenido íntimo no consensuado (NCII).",
                    "Artificial intelligence is used strictly to estimate nutritional values of food and meals and offer general wellness guidance. Nutrievolution does not generate, edit, or process images of people or non-consensual intimate imagery (NCII)."
                  )}
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[var(--primary)]">
                <Link href="/legal/privacidad" className="hover:underline">
                  {tr("Política de privacidad", "Privacy policy")}
                </Link>
                <Link href="/legal/terminos" className="hover:underline">
                  {tr("Condiciones del servicio", "Terms of service")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Pie legal completo */}
      <footer className="border-t border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-5 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.svg"
                alt="Nutrievolution"
                className="h-8 w-8 rounded-lg"
              />
              <span className="font-display text-lg font-semibold text-[var(--on-surface)]">
                {LEGAL_CONFIG.brandName}
              </span>
            </div>
            <p className="text-xs text-[var(--on-surface-variant)]">
              © {new Date().getFullYear()} {LEGAL_CONFIG.ownerName} ·{" "}
              {tr(
                "Información nutricional orientativa, no sustituye consejo médico profesional.",
                "Informational nutrition estimates only, not medical advice."
              )}
            </p>
          </div>

          <nav
            aria-label={tr("Enlaces legales", "Legal links")}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[var(--on-surface-variant)]"
          >
            <Link
              href="/legal/aviso-legal"
              className="hover:text-[var(--primary)] hover:underline"
            >
              {tr("Aviso legal", "Legal notice")}
            </Link>
            <Link
              href="/legal/privacidad"
              className="hover:text-[var(--primary)] hover:underline"
            >
              {tr("Privacidad", "Privacy")}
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
              {tr("Términos", "Terms")}
            </Link>
            <Link
              href="/legal/baja-cuenta"
              className="hover:text-[var(--primary)] hover:underline"
            >
              {tr("Baja de cuenta", "Delete account")}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
