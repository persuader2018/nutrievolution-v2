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

export type AppShellTab =
  | "diario"
  | "alimentos"
  | "cuerpo"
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
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "diario",
    href: "/diario",
    label: "Diario",
    icon: BookOpen,
  },
  {
    id: "alimentos",
    href: "/diario/alimentos",
    label: "Añadir comida",
    icon: UtensilsCrossed,
  },
  {
    id: "cuerpo",
    href: "/diario/cuerpo",
    label: "Cuerpo y agua",
    icon: Droplets,
  },
  {
    id: "ia-premium",
    href: "/ia-premium",
    label: "IA Premium",
    icon: Sparkles,
  },
  {
    id: "evolucion",
    href: "/evolucion",
    label: "Evolución",
    icon: TrendingUp,
  },
  {
    id: "cuenta",
    href: "/cuenta",
    label: "Cuenta",
    icon: UserCircle2,
  },
];

const MOBILE_NAV_ITEMS: Array<{
  id: "diario" | "ia-premium" | "cuerpo" | "evolucion";
  href: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "diario",
    href: "/diario",
    shortLabel: "Diario",
    icon: BookOpen,
  },
  {
    id: "ia-premium",
    href: "/ia-premium",
    shortLabel: "IA",
    icon: Sparkles,
  },
  {
    id: "cuerpo",
    href: "/diario/cuerpo",
    shortLabel: "Cuerpo",
    icon: Droplets,
  },
  {
    id: "evolucion",
    href: "/evolucion",
    shortLabel: "Evolución",
    icon: TrendingUp,
  },
];

const DEFAULT_TITLES: Record<
  AppShellTab,
  { title: string; shortTitle: string; subtitle: string }
> = {
  diario: {
    title: "Diario nutricional",
    shortTitle: "Diario",
    subtitle: "Calorías, macronutrientes y tomas del día con claridad",
  },
  alimentos: {
    title: "Añadir comida y recetas",
    shortTitle: "Alimentos",
    subtitle: "Base española verificada, escáner de barras y recetas",
  },
  cuerpo: {
    title: "Cuerpo, hidratación y racha",
    shortTitle: "Cuerpo",
    subtitle: "Agua diaria, medidas corporales y progreso fotográfico",
  },
  "ia-premium": {
    title: "Estudio IA Premium",
    shortTitle: "IA Premium",
    subtitle: "Analiza platos por foto, texto natural o etiqueta nutricional",
  },
  evolucion: {
    title: "Evolución y progreso",
    shortTitle: "Evolución",
    subtitle: "Tendencias de macros, peso, coach semanal y comparador",
  },
  cuenta: {
    title: "Cuenta y plan PRO",
    shortTitle: "Cuenta",
    subtitle: "Privacidad local-first, sincronización y suscripción",
  },
  legal: {
    title: "Información legal",
    shortTitle: "Legal",
    subtitle: "Transparencia, privacidad RGPD y condiciones de uso",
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

  const resolvedTitle = pageTitle ?? DEFAULT_TITLES[activeTab].title;
  const resolvedShortTitle = pageTitle ?? DEFAULT_TITLES[activeTab].shortTitle;
  const resolvedSubtitle = pageSubtitle ?? DEFAULT_TITLES[activeTab].subtitle;

  return (
    <div className="min-h-screen text-[var(--on-background)]">
      {/* Sidebar editorial fijo en escritorio (256px) con degradado verde botánico profundo */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col justify-between overflow-y-auto px-4 py-6 text-[#F7FAF5] shadow-2xl lg:flex"
        style={{
          background:
            "linear-gradient(180deg, #003221 0%, #00402A 52%, #004830 100%)",
        }}
      >
        <div className="relative space-y-7">
          {/* Halo botánico decorativo sutil */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#C8E7D4]/12 blur-2xl"
          />

          {/* Marca luminosa */}
          <Link
            href="/"
            className="group relative flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors hover:bg-white/8"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-md ring-1 ring-white/30 transition-transform duration-300 group-hover:scale-105">
              <img
                src="/logo.svg"
                alt="Nutrievolution"
                className="h-full w-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[19px] font-semibold leading-tight tracking-tight text-white">
                Nutrievolution
              </p>
              <p className="truncate text-[11px] font-medium tracking-wide text-[#C8E7D4]/80">
                Botanical Precision
              </p>
            </div>
          </Link>

          {/* Navegación principal */}
          <nav aria-label="Navegación principal" className="space-y-1.5">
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
                      : "text-[#E6F4EC]/82 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-[19px] w-[19px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? "text-[#005036]" : "text-[#C8E7D4]"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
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
                      {subscription.tier === "pro" ? "PRO" : "IA"}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bloque inferior: racha, privacidad y enlaces legales discretos */}
        <div className="mt-6 space-y-3.5">
          <div className="rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                {isCloudConnected ? (
                  <>
                    <Cloud className="h-4 w-4 text-[#C8E7D4]" />
                    <span className="truncate">Nube activa</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-[#C8E7D4]" />
                    <span>100% privado local</span>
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
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#E6F4EC]/75">
              {isCloudConnected && cloudUserEmail
                ? cloudUserEmail
                : "Tus registros y fotos se guardan de forma privada en tu dispositivo."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-[11px] text-[#C8E7D4]/70">
            <Link
              href="/legal/privacidad"
              className="transition-colors hover:text-white hover:underline"
            >
              Privacidad
            </Link>
            <Link
              href="/legal/baja-cuenta"
              className="transition-colors hover:text-white hover:underline"
            >
              Baja
            </Link>
            <Link
              href="/legal/aviso-legal"
              className="transition-colors hover:text-white hover:underline"
            >
              Aviso legal
            </Link>
          </div>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex min-h-screen flex-col lg:pl-[256px]">
        {/* Header superior sticky con efecto cristal */}
        <header className="sticky top-0 z-20 border-b border-[var(--outline-variant)]/70 bg-[#F6F8F4]/86 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6 lg:px-8">
            {/* Identidad compacta en móvil / título editorial en escritorio */}
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-[var(--outline-variant)]/80 lg:hidden"
                aria-label="Inicio"
              >
                <img
                  src="/logo.svg"
                  alt="Nutrievolution"
                  className="h-full w-full object-contain"
                />
              </Link>
              <div className="min-w-0">
                <h1 className="font-display text-[19px] font-semibold leading-tight tracking-tight text-[var(--on-surface)] sm:text-[24px]">
                  <span className="sm:hidden">{resolvedShortTitle}</span>
                  <span className="hidden sm:inline">{resolvedTitle}</span>
                </h1>
                <p className="hidden text-[12px] text-[var(--on-surface-variant)] sm:block">
                  {resolvedSubtitle}
                </p>
              </div>
            </div>

            {/* Acciones contextuales + acceso rápido a Cuenta en móvil */}
            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              {!headerActions && (
                <span className="hidden items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--on-surface-variant)] sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>{isCloudConnected ? "Sincronizado" : "Modo local"}</span>
                </span>
              )}
              <Link
                href="/cuenta"
                aria-label="Cuenta y plan PRO"
                aria-current={activeTab === "cuenta" ? "page" : undefined}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all lg:hidden ${
                  activeTab === "cuenta"
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm"
                    : "border-[var(--outline-variant)] bg-white/85 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
                }`}
              >
                <UserCircle2 className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </header>

        {/* Contenido principal */}
        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7">
          {children}
        </main>
      </div>

      {/* Barra inferior flotante tipo cápsula cristal en móvil */}
      <nav
        aria-label="Navegación móvil"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
      >
        <div className="glass-light pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-1 rounded-full p-1.5 shadow-xl">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === "diario" && activeTab === "alimentos");
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-[var(--primary)] text-white shadow-md shadow-[#005036]/25"
                    : "text-[var(--on-surface-variant)] hover:bg-[var(--primary-soft)]/70 hover:text-[var(--primary)]"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default AppShell;
