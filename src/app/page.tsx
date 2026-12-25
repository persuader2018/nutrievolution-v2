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

const MEAL_SHOWCASE = [
  {
    key: "desayuno",
    title: "Desayuno",
    subtitle: "Energía limpia para empezar",
    kcal: "435 kcal",
    image: "/images/meal-desayuno.png",
  },
  {
    key: "almuerzo",
    title: "Almuerzo",
    subtitle: "Proteína y equilibrio mediterráneo",
    kcal: "645 kcal",
    image: "/images/meal-almuerzo.png",
  },
  {
    key: "cena",
    title: "Cena",
    subtitle: "Ligera, saciante y reparadora",
    kcal: "510 kcal",
    image: "/images/meal-cena.png",
  },
  {
    key: "otros",
    title: "Tentempié",
    subtitle: "Snacks reales entre horas",
    kcal: "260 kcal",
    image: "/images/meal-snack.png",
  },
];

export default function HomePage() {
  const isNativeApp = useIsNativeAndroidApp();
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
        {/* Foto de fondo + scrim esmeralda profundo */}
        <img
          src="/images/hero-mediterranean.png"
          alt="Mesa mediterránea con ingredientes frescos y equilibrados"
          className="absolute inset-0 h-full w-full scale-[1.02] object-cover object-center"
        />
        <div className="hero-scrim absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#002216]/90 via-[#003120]/70 to-[#002216]/45" />

        {/* Adorno botánico sutil en esquina */}
        <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-56 w-56 text-white/12" />

        {/* Navegación superior translúcida */}
        <header className="relative z-20 mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="Nutrievolution"
              className="h-10 w-10 rounded-xl shadow-md ring-1 ring-white/25"
            />
            <div>
              <span className="font-display text-[20px] font-semibold tracking-tight text-white">
                Nutrievolution
              </span>
              <span className="hidden text-[12px] font-medium text-emerald-100/85 sm:block">
                Diario nutricional inteligente
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[14px] font-medium text-white/85 md:flex"
          >
            <Link
              href="/diario"
              className="transition-colors hover:text-white"
            >
              Diario
            </Link>
            <Link
              href="/diario/alimentos"
              className="transition-colors hover:text-white"
            >
              Alimentos
            </Link>
            <Link
              href="/ia-premium"
              className="transition-colors hover:text-white"
            >
              IA Premium
            </Link>
            <Link
              href="/evolucion"
              className="transition-colors hover:text-white"
            >
              Evolución
            </Link>
            <Link
              href="/cuenta"
              className="transition-colors hover:text-white"
            >
              Cuenta
            </Link>
          </nav>

          {!isNativeApp && (
            <Link
              href="/diario"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#003825] shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E6F4EC] active:scale-[0.98]"
            >
              <span>Abrir diario</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </header>

        {/* Contenido Hero */}
        <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 pb-20 pt-8 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pb-28 lg:pt-14">
          {/* Copy editorial */}
          <div className="space-y-6 lg:col-span-7">
            <div className="animate-fade-up glass-dark inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12px] font-semibold text-emerald-100">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>Privacidad local-first · Sin cuenta obligatoria</span>
            </div>

            <h1 className="animate-fade-up-delay-1 font-display text-[40px] font-semibold leading-[1.06] tracking-[-0.02em] text-white sm:text-[56px] lg:text-[64px]">
              Tu nutrición,{" "}
              <span className="italic text-[#C8E7D4]">evolucionada</span>.
            </h1>

            <p className="animate-fade-up-delay-2 max-w-[560px] text-[16px] leading-relaxed text-emerald-50/90 sm:text-[18px]">
              Come mejor, muévete a tu ritmo y ve resultados reales. Registra
              tus comidas en segundos con más de 285 alimentos españoles,
              escáner de código de barras y análisis al instante por foto o
              texto.
            </p>

            <div className="animate-fade-up-delay-3 flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <Link
                href="/diario"
                className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full bg-white px-7 py-3 text-[15px] font-semibold text-[#003825] shadow-xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E6F4EC] active:scale-[0.98]"
              >
                <span>Empezar mi diario</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/ia-premium"
                className="glass-dark inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full px-7 py-3 text-[15px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20 active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>Analizar plato con IA</span>
              </Link>
            </div>
          </div>

          {/* Tarjetas flotantes efecto cristal */}
          <div className="relative space-y-4 lg:col-span-5">
            {/* Tarjeta anillo calórico */}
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
                  <span className="absolute font-display text-[17px] font-bold text-[#005036] tabular-nums">
                    {isNativeApp && hydrated ? `${realKcalPct}%` : "78%"}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                    Resumen del día
                  </p>
                  {isNativeApp && hydrated ? (
                    <>
                      <p className="font-display text-[24px] font-bold leading-tight text-[var(--on-surface)] tabular-nums">
                        {todayTotals.calories}{" "}
                        <span className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                          / {goals.calories} kcal
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] font-semibold tabular-nums">
                        <span className="rounded-full bg-[#0F766E]/12 px-2 py-0.5 text-[#0F766E]">
                          P {todayTotals.protein}g
                        </span>
                        <span className="rounded-full bg-[#B45309]/12 px-2 py-0.5 text-[#B45309]">
                          C {todayTotals.carbs}g
                        </span>
                        <span className="rounded-full bg-[#914847]/12 px-2 py-0.5 text-[#914847]">
                          G {todayTotals.fat}g
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-[24px] font-bold leading-tight text-[var(--on-surface)] tabular-nums">
                        1.640{" "}
                        <span className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                          / 2.100 kcal
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] font-semibold tabular-nums">
                        <span className="rounded-full bg-[#0F766E]/12 px-2 py-0.5 text-[#0F766E]">
                          P 128g
                        </span>
                        <span className="rounded-full bg-[#B45309]/12 px-2 py-0.5 text-[#B45309]">
                          C 162g
                        </span>
                        <span className="rounded-full bg-[#914847]/12 px-2 py-0.5 text-[#914847]">
                          G 54g
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Tarjeta flotante: en app Android muestra estado de cuenta / alta; en web mantiene ejemplo plato IA */}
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
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isProActive
                            ? "bg-[#FDE68A] text-[#002D1E]"
                            : "bg-white/15 text-emerald-100"
                        }`}
                      >
                        {isProActive && <Crown className="h-3 w-3" />}
                        {isProActive
                          ? subscription.provider === "manual" &&
                            trialDaysLeft !== null
                            ? `PRO · ${trialDaysLeft}d gratis`
                            : "PRO Activo"
                          : "Plan Gratis"}
                      </span>
                      {streak.currentStreak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-[#FDE68A] tabular-nums">
                          <Flame className="h-3 w-3" />
                          {streak.currentStreak}d
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate font-display text-[17px] font-semibold text-white">
                      {profile.name && profile.name !== "Invitado"
                        ? profile.name
                        : cloudUserEmail}
                    </p>
                    <p className="truncate text-[12px] text-emerald-100/85">
                      {cloudUserEmail} · Toca para abrir Cuenta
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
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FDE68A]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>3 meses PRO gratis sin tarjeta</span>
                    </div>
                    <p className="truncate font-display text-[17px] font-semibold text-white">
                      Crea tu cuenta o inicia sesión
                    </p>
                    <p className="text-[12px] text-emerald-100/85">
                      Guarda tu progreso y activa todas las funciones PRO
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#FDE68A]" />
                </Link>
              )
            ) : (
              <div className="glass-dark flex items-center gap-3.5 rounded-[22px] p-4 sm:ml-8">
                <img
                  src="/images/dish-salmon-bowl.png"
                  alt="Bol de salmón, quinoa y aguacate"
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-white/25"
                />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Detectado en 3 segundos</span>
                  </div>
                  <p className="truncate font-display text-[17px] font-semibold text-white">
                    Bol de salmón y quinoa
                  </p>
                  <p className="font-mono text-[12px] text-emerald-100/85 tabular-nums">
                    645 kcal · 43g P · 50g C · 29g G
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
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                Tu día de un vistazo
              </p>
              <h2 className="mt-2 font-display text-[30px] font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-[38px]">
                Cada comida, <span className="italic text-[var(--primary)]">organizada</span> y visual
              </h2>
            </div>
            <Link
              href="/diario"
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--primary)] hover:underline"
            >
              <span>Ver mi diario de hoy</span>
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
                    alt={meal.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#002216]/80 via-[#002216]/20 to-transparent" />
                  <span className="glass-dark absolute right-3 top-3 rounded-full px-3 py-1 font-mono text-[11px] font-semibold tabular-nums">
                    {meal.kcal}
                  </span>
                  <div className="absolute inset-x-4 bottom-3.5 text-white">
                    <h3 className="font-display text-[22px] font-semibold leading-tight">
                      {meal.title}
                    </h3>
                    <p className="mt-0.5 text-[12px] text-emerald-100/90">
                      {meal.subtitle}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* FUNCIONES CON FOTOS REALES Y PROFUNDIDAD */}
        <section className="relative overflow-hidden border-y border-[var(--outline-variant)]/70 bg-[var(--surface-container-low)] py-16 lg:py-22">
          <BotanicalCornerOrnament className="pointer-events-none absolute -left-8 bottom-0 h-52 w-52 rotate-180 text-[var(--primary)]/8" />

          <div className="relative mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">
                Rápido, fácil y sin líos
              </p>
              <h2 className="mt-2 font-display text-[30px] font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-[38px]">
                Haz foto a tu plato,{" "}
                <span className="italic text-[var(--primary)]">y listo</span>
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/dish-chicken-med.png"
                    alt="Alimentos frescos españoles"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <ScanBarcode className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-[21px] font-semibold text-[var(--on-surface)]">
                    Base española y escáner
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                    285+ alimentos verificados de España, búsqueda en Open Food
                    Facts, código de barras EAN y tus recetas frecuentes en 1
                    toque.
                  </p>
                </div>
              </article>

              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/dish-salmon-bowl.png"
                    alt="Análisis de plato con inteligencia artificial"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-container)] text-[var(--accent)]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-[21px] font-semibold text-[var(--on-surface)]">
                    IA multimodal al instante
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                    Sube una foto del plato, escribe lo que comiste en lenguaje
                    natural o lee etiquetas nutricionales con ajuste de gramos
                    en vivo.
                  </p>
                </div>
              </article>

              <article className="card-elevated overflow-hidden rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <div className="h-44 overflow-hidden">
                  <img
                    src="/images/bg-hydration.png"
                    alt="Hidratación, cuerpo y evolución"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--tertiary-container)] text-[var(--tertiary)]">
                    <Droplets className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-[21px] font-semibold text-[var(--on-surface)]">
                    Hidratación, cuerpo y progreso
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--on-surface-variant)]">
                    Metas Mifflin-St Jeor, botella interactiva de agua, racha
                    diaria, comparador visual antes/después y gráficas claras.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECCIÓN NUTRIEVOLUTION PRO OSCURA-ESMERALDA CON ACENTOS ÁMBAR */}
        <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#00291B] via-[#003E29] to-[#005036] p-7 text-white shadow-2xl sm:p-10 lg:p-12">
            <BotanicalCornerOrnament className="pointer-events-none absolute right-0 top-0 h-60 w-60 text-white/10" />

            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3.5 py-1 text-[12px] font-semibold text-amber-200 ring-1 ring-amber-300/30">
                <TrendingUp className="h-3.5 w-3.5" />
                Planes transparentes · Sin permanencia
              </span>
              <h2 className="mt-3 font-display text-[30px] font-semibold leading-tight sm:text-[40px]">
                Empieza gratis, da el salto a{" "}
                <span className="italic text-amber-200">Nutrievolution PRO</span>
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-emerald-100/90">
                Tu diario nutricional completo es gratis y privado en tu
                dispositivo. Activa PRO para desbloquear IA ilimitada y Coach
                Semanal personalizado.
              </p>
            </div>

            <div className="relative z-10 mt-9 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Plan Gratis */}
              <div className="glass-dark flex flex-col justify-between rounded-[24px] p-7">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-emerald-200">
                    Plan Gratis
                  </p>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="font-display text-[40px] font-bold tabular-nums">
                      0 €
                    </span>
                    <span className="text-[14px] text-emerald-100/80">
                      / para siempre
                    </span>
                  </div>
                  <ul className="mt-6 space-y-3 text-[14px] text-emerald-50">
                    {[
                      "Diario completo de comidas, calorías y macros",
                      "Base de 285+ alimentos españoles, Open Food Facts y escáner EAN",
                      "5 análisis de plato o texto con IA cada mes",
                      "Hidratación, racha, metas Mifflin-St Jeor y backup JSON",
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/diario"
                  className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-white/20"
                >
                  Comenzar gratis ahora
                </Link>
              </div>

              {/* Plan PRO — Oferta de lanzamiento */}
              <div className="flex flex-col justify-between rounded-[24px] border border-amber-300/40 bg-white p-7 text-[var(--on-surface)] shadow-xl">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                      Nutrievolution PRO
                    </p>
                    <span className="rounded-full bg-[var(--accent-container)] px-3 py-1 text-[11px] font-bold text-[var(--on-accent-container)]">
                      Oferta de lanzamiento
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-display text-[40px] font-bold text-[var(--on-surface)] tabular-nums">
                      0 €
                    </span>
                    <span className="text-[14px] font-semibold text-[var(--on-surface-variant)]">
                      los 3 primeros meses (sin tarjeta)
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-semibold text-[var(--primary)]">
                    Después 1,99 €/mes · Cancelación gratuita en cualquier momento
                  </p>

                  <ul className="mt-6 space-y-3 text-[14px] text-[var(--on-surface)]">
                    {[
                      "Análisis IA ilimitados (foto de plato, lenguaje natural y etiquetas)",
                      "Coach Nutricional Semanal IA con consejos prácticos a tu ritmo",
                      "Stories 9:16 con frase motivadora IA y resumen visual del día",
                      "Sincronización opcional en la nube y cancelación gratis cuando quieras",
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
                  className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-[14px] font-semibold text-white transition-all hover:bg-[var(--primary-container)]"
                >
                  <span>Activar 3 meses gratis (0 €)</span>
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
                className="font-display text-[20px] font-semibold text-[var(--on-surface)] sm:text-[22px]"
              >
                Acerca de Nutrievolution y uso de datos
              </h2>
              <div className="mt-4 grid gap-4 text-[14px] leading-relaxed text-[var(--on-surface-variant)] md:grid-cols-3">
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    Objetivo de la app:
                  </strong>{" "}
                  Nutrievolution es una aplicación web y móvil de diario
                  nutricional para registrar comidas, calorías, macronutrientes,
                  hidratación y seguimiento personal de hábitos de bienestar.
                </p>
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    Acceso con Google:
                  </strong>{" "}
                  Cuando inicias sesión con Google, solicitamos únicamente
                  permisos básicos de autenticación (openid, email y profile)
                  para crear tu cuenta y sincronizar tu diario nutricional.
                </p>
                <p>
                  <strong className="font-semibold text-[var(--on-surface)]">
                    Uso responsable de la IA:
                  </strong>{" "}
                  La inteligencia artificial se emplea exclusivamente para
                  estimar valores nutricionales de alimentos y comidas y ofrecer
                  orientación general de bienestar. Nutrievolution no genera,
                  edita ni procesa imágenes de personas ni contenido íntimo no
                  consensuado (NCII).
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[var(--primary)]">
                <Link href="/legal/privacidad" className="hover:underline">
                  Política de privacidad
                </Link>
                <Link href="/legal/terminos" className="hover:underline">
                  Condiciones del servicio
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
              <span className="font-display text-[18px] font-semibold text-[var(--on-surface)]">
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
