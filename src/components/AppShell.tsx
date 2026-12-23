"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  UtensilsCrossed,
  Droplets,
  Sparkles,
  TrendingUp,
  UserCircle2,
  ShieldCheck,
  Cloud,
  Flame,
} from "lucide-react";
import { useNutritionStore } from "@/lib/store";
import { useIsNativeAndroidApp } from "@/lib/platform";
import { useI18n } from "@/lib/i18n";

export type AppShellTab =
  | "diario"
  | "alimentos"
  | "hidratacion"
  | "ia-premium"
  | "evolucion"
  | "cuenta"
  | "legal";

export interface AppShellProps {
  activeTab: AppShellTab;
  headerActions?: React.ReactNode;
  pageTitle?: string;
  pageSubtitle?: string;
  children: React.ReactNode;
}

const DESKTOP_NAV_ITEMS: Array<{
  id: Exclude<AppShellTab, "legal">;
  href: string;
  labelEs: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "diario",
    href: "/diario",
    labelEs: "Diario",
    labelEn: "Diary",
    icon: BookOpen,
  },
  {
    id: "alimentos",
    href: "/diario/alimentos",
    labelEs: "Alimentos",
    labelEn: "Food",
    icon: UtensilsCrossed,
  },
  {
    id: "hidratacion",
    href: "/hidratacion",
    labelEs: "Hidratación",
    labelEn: "Hydration",
    icon: Droplets,
  },
  {
    id: "ia-premium",
    href: "/ia-premium",
    labelEs: "IA Premium",
    labelEn: "AI Premium",
    icon: Sparkles,
  },
  {
    id: "evolucion",
    href: "/evolucion",
    labelEs: "Evolución",
    labelEn: "Progress",
    icon: TrendingUp,
  },
  {
    id: "cuenta",
    href: "/cuenta",
    labelEs: "Cuenta",
    labelEn: "Account",
    icon: UserCircle2,
  },
];

const MOBILE_NAV_ITEMS: Array<{
  id: "diario" | "alimentos" | "hidratacion" | "ia-premium" | "evolucion";
  href: string;
  shortEs: string;
  shortEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "diario",
    href: "/diario",
    shortEs: "Diario",
    shortEn: "Diary",
    icon: BookOpen,
  },
  {
    id: "alimentos",
    href: "/diario/alimentos",
    shortEs: "Comida",
    shortEn: "Food",
    icon: UtensilsCrossed,
  },
  {
    id: "hidratacion",
    href: "/hidratacion",
    shortEs: "Agua",
    shortEn: "Water",
    icon: Droplets,
  },
  {
    id: "ia-premium",
    href: "/ia-premium",
    shortEs: "IA",
    shortEn: "AI",
    icon: Sparkles,
  },
  {
    id: "evolucion",
    href: "/evolucion",
    shortEs: "Progreso",
    shortEn: "Stats",
    icon: TrendingUp,
  },
];

const DEFAULT_TITLES: Record<
  AppShellTab,
  {
    titleEs: string;
    titleEn: string;
    shortEs: string;
    shortEn: string;
    subEs: string;
    subEn: string;
  }
> = {
  diario: {
    titleEs: "Diario nutricional",
    titleEn: "Nutrition diary",
    shortEs: "Diario",
    shortEn: "Diary",
    subEs: "Calorías, macronutrientes y tomas del día con claridad",
    subEn: "Daily calories, macros and meals at a glance",
  },
  alimentos: {
    titleEs: "Alimentos y recetas",
    titleEn: "Foods & recipes",
    shortEs: "Alimentos",
    shortEn: "Food",
    subEs: "Base de alimentos, búsqueda online, escáner y recetas",
    subEn: "Food database, online search, barcode scanner and recipes",
  },
  hidratacion: {
    titleEs: "Hidratación diaria",
    titleEn: "Daily hydration",
    shortEs: "Hidratación",
    shortEn: "Water",
    subEs: "Controla tu agua diaria y mantén tu racha activa",
    subEn: "Track your daily water intake and keep your streak going",
  },
  "ia-premium": {
    titleEs: "Estudio IA Premium",
    titleEn: "AI Premium Studio",
    shortEs: "IA Premium",
    shortEn: "AI Studio",
    subEs: "Analiza platos por foto, texto natural o etiqueta nutricional",
    subEn: "Analyze meals by photo, natural text or nutrition label",
  },
  evolucion: {
    titleEs: "Registro corporal y evolución",
    titleEn: "Body log & progress",
    shortEs: "Evolución",
    shortEn: "Progress",
    subEs: "Peso, grasa corporal, fotos de progreso, gráficas y coach IA",
    subEn: "Weight, body fat, progress photos, charts and AI coach",
  },
  cuenta: {
    titleEs: "Cuenta y plan PRO",
    titleEn: "Account & PRO plan",
    shortEs: "Cuenta",
    shortEn: "Account",
    subEs: "Privacidad local, sincronización en la nube y suscripción",
    subEn: "Local privacy, cloud sync and subscription",
  },
  legal: {
    titleEs: "Información legal",
    titleEn: "Legal information",
    shortEs: "Legal",
    shortEn: "Legal",
    subEs: "Transparencia, privacidad y condiciones de uso",
    subEn: "Transparency, privacy and terms of use",
  },
};

export function AppShell({
  activeTab,
  headerActions,
  pageTitle,
  pageSubtitle,
  children,
}: AppShellProps) {
  const { isCloudConnected, cloudUserEmail, subscription, streak } =
    useNutritionStore();
  const { locale, setLocale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const isNativeApp = useIsNativeAndroidApp();

  const defaults = DEFAULT_TITLES[activeTab];
  const resolvedTitle = pageTitle ?? tr(defaults.titleEs, defaults.titleEn);
  const resolvedShortTitle = pageTitle ?? tr(defaults.shortEs, defaults.shortEn);
  const resolvedSubtitle = pageSubtitle ?? tr(defaults.subEs, defaults.subEn);

  return (
    <div className="min-h-screen text-[var(--on-background)]">
      {/* Sidebar fijo en escritorio (256px) */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col justify-between overflow-y-auto px-4 py-6 text-[#F7FAF5] shadow-2xl lg:flex"
        style={{
          background:
            "linear-gradient(180deg, #003221 0%, #00402A 52%, #004830 100%)",
        }}
      >
        <div className="relative space-y-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#C8E7D4]/12 blur-2xl"
          />

          {/* Marca limpia + selector de idioma ES | EN */}
          <div className="relative flex items-center justify-between gap-2">
            <Link
              href="/"
              className="group flex min-w-0 items-center gap-2.5 rounded-2xl px-2 py-1.5 transition-colors hover:bg-white/8"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-md ring-1 ring-white/30 transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/logo.svg"
                  alt="Nutrievolution"
                  className="h-full w-full object-contain"
                />
              </span>
              <p className="truncate font-display text-[19px] font-semibold leading-tight tracking-tight text-white">
                Nutrievolution
              </p>
            </Link>

            <div
              role="group"
              aria-label={tr("Idioma", "Language")}
              className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-white/10 p-0.5 text-[11px] font-bold"
            >
              <button
                type="button"
                onClick={() => setLocale("es")}
                aria-pressed={locale === "es"}
                className={`rounded-full px-2 py-1 transition-colors ${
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
                className={`rounded-full px-2 py-1 transition-colors ${
                  locale === "en"
                    ? "bg-white text-[#003825]"
                    : "text-emerald-100 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Navegación principal */}
          <nav
            aria-label={tr("Navegación principal", "Main navigation")}
            className="space-y-1.5"
          >
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold transition-all duration-200 ${
                    isActive
                      ? "bg-white text-[#003825] shadow-lg shadow-black/15"
                      : "text-[#E6F4EC]/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-[19px] w-[19px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? "text-[#005036]" : "text-[#C8E7D4]"
                    }`}
                  />
                  <span className="truncate">
                    {tr(item.labelEs, item.labelEn)}
                  </span>
                  {item.id === "ia-premium" && (
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        subscription.tier === "pro"
                          ? isActive
                            ? "bg-[#FEF3C7] text-[#78350F]"
                            : "bg-[#F59E0B]/25 text-[#FDE68A]"
                          : isActive
                            ? "bg-[#E6F4EC] text-[#005036]"
                            : "bg-white/12 text-[#C8E7D4]"
                      }`}
                    >
                      {subscription.tier === "pro"
                        ? "PRO"
                        : tr("IA", "AI")}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bloque inferior: racha, privacidad y enlaces legales */}
        <div className="mt-6 space-y-3.5">
          <div className="rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                {isCloudConnected ? (
                  <>
                    <Cloud className="h-4 w-4 text-[#C8E7D4]" />
                    <span className="truncate">
                      {tr("Nube activa", "Cloud sync on")}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-[#C8E7D4]" />
                    <span>{tr("100% privado local", "100% local private")}</span>
                  </>
                )}
              </div>
              {streak.currentStreak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7]/20 px-2 py-0.5 text-[11px] font-bold text-[#FDE68A] tabular-nums">
                  <Flame className="h-3 w-3" />
                  {streak.currentStreak}d
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#E6F4EC]/80">
              {isCloudConnected && cloudUserEmail
                ? cloudUserEmail
                : tr(
                    "Tus registros y fotos se guardan de forma privada en tu dispositivo.",
                    "Your logs and photos stay privately stored on your device."
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-[11px] text-[#C8E7D4]/75">
            <Link
              href="/legal/privacidad"
              className="transition-colors hover:text-white hover:underline"
            >
              {tr("Privacidad", "Privacy")}
            </Link>
            <Link
              href="/legal/baja-cuenta"
              className="transition-colors hover:text-white hover:underline"
            >
              {tr("Baja", "Delete")}
            </Link>
            <Link
              href="/legal/aviso-legal"
              className="transition-colors hover:text-white hover:underline"
            >
              {tr("Aviso legal", "Legal notice")}
            </Link>
          </div>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex min-h-screen flex-col lg:pl-[256px]">
        {/* Header superior sticky con safe-area para Android 15/16 edge-to-edge */}
        <header className="mobile-safe-top sticky top-0 z-20 border-b border-[var(--outline-variant)]/70 bg-[#F6F8F4]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href="/"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-[var(--outline-variant)]/80 sm:h-9 sm:w-9 lg:hidden"
                aria-label={tr("Inicio", "Home")}
              >
                <img
                  src="/logo.svg"
                  alt="Nutrievolution"
                  className="h-full w-full object-contain"
                />
              </Link>
              <div className="min-w-0">
                <h1 className="truncate font-display text-[18px] font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-[23px]">
                  <span className="sm:hidden">{resolvedShortTitle}</span>
                  <span className="hidden sm:inline">{resolvedTitle}</span>
                </h1>
                <p className="hidden text-[12.5px] text-[var(--on-surface-variant)] sm:block">
                  {resolvedSubtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {headerActions}
              {!headerActions && (
                <span className="hidden items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-[var(--on-surface-variant)] sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>
                    {isCloudConnected
                      ? tr("Sincronizado", "Synced")
                      : tr("Modo local", "Local mode")}
                  </span>
                </span>
              )}

              {/* Selector compacto ES | EN en cabecera móvil (cabe cómodo en 360px) */}
              <div
                role="group"
                aria-label={tr("Idioma", "Language")}
                className="inline-flex h-9 shrink-0 items-center rounded-full border border-[var(--outline-variant)] bg-white/90 p-0.5 text-[11px] font-bold lg:hidden"
              >
                <button
                  type="button"
                  onClick={() => setLocale("es")}
                  aria-pressed={locale === "es"}
                  className={`h-7 rounded-full px-2 transition-colors ${
                    locale === "es"
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => setLocale("en")}
                  aria-pressed={locale === "en"}
                  className={`h-7 rounded-full px-2 transition-colors ${
                    locale === "en"
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--on-surface-variant)]"
                  }`}
                >
                  EN
                </button>
              </div>

              <Link
                href="/cuenta"
                aria-label={tr("Cuenta y plan PRO", "Account & PRO plan")}
                aria-current={activeTab === "cuenta" ? "page" : undefined}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all lg:hidden ${
                  activeTab === "cuenta"
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm"
                    : "border-[var(--outline-variant)] bg-white/90 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
                }`}
              >
                <UserCircle2 className="h-[18px] w-[18px]" />
              </Link>
            </div>
          </div>
        </header>

        {/* Contenido principal */}
        <main
          className={`mx-auto w-full max-w-[1220px] flex-1 px-3.5 pb-28 sm:px-6 sm:pt-5 lg:px-8 lg:pb-12 lg:pt-7 ${
            isNativeApp ? "pt-2.5" : "pt-4"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Barra inferior flotante en móvil con 5 columnas exactas y safe-area inferior */}
      <nav
        aria-label={tr("Navegación móvil", "Mobile navigation")}
        className="mobile-safe-bottom pointer-events-none fixed inset-x-0 z-30 px-2.5 lg:hidden"
      >
        <div className="glass-light pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center gap-0.5 rounded-[24px] p-1 shadow-xl">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[11px] font-semibold transition-all ${
                  isActive
                    ? "bg-[var(--primary)] text-white shadow-sm"
                    : "text-[var(--on-surface-variant)] hover:text-[var(--primary)]"
                }`}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span className="truncate">
                  {tr(item.shortEs, item.shortEn)}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default AppShell;
