"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  Sparkles,
  TrendingUp,
  UserCircle2,
  ShieldCheck,
  Cloud,
} from "lucide-react";
import { useNutritionStore } from "@/lib/store";

export type AppShellTab =
  | "diario"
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

const NAV_ITEMS: Array<{
  id: Exclude<AppShellTab, "legal">;
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "diario",
    href: "/diario",
    label: "Diario nutricional",
    shortLabel: "Diario",
    icon: BookOpen,
  },
  {
    id: "ia-premium",
    href: "/ia-premium",
    label: "IA Premium",
    shortLabel: "IA",
    icon: Sparkles,
  },
  {
    id: "evolucion",
    href: "/evolucion",
    label: "Evolución",
    shortLabel: "Evolución",
    icon: TrendingUp,
  },
  {
    id: "cuenta",
    href: "/cuenta",
    label: "Cuenta y PRO",
    shortLabel: "Cuenta",
    icon: UserCircle2,
  },
];

const DEFAULT_TITLES: Record<
  AppShellTab,
  { title: string; shortTitle: string; subtitle: string }
> = {
  diario: {
    title: "Diario nutricional",
    shortTitle: "Diario",
    subtitle: "Tu registro diario de calorías, macros e hidratación",
  },
  "ia-premium": {
    title: "Analizador de plato IA",
    shortTitle: "Analizador IA",
    subtitle: "Estima calorías y macros con foto, texto o etiqueta",
  },
  evolucion: {
    title: "Evolución y progreso",
    shortTitle: "Evolución",
    subtitle: "Tendencias de macros, peso y comparativa visual",
  },
  cuenta: {
    title: "Cuenta y suscripción",
    shortTitle: "Cuenta",
    subtitle: "Privacidad local-first, sincronización y plan PRO",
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
    <div className="min-h-screen bg-[var(--background)] text-[var(--on-background)]">
      {/* Sidebar fijo en escritorio (240px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col justify-between border-r border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-4 py-6 lg:flex">
        <div className="space-y-8">
          {/* Marca */}
          <Link
            href="/"
            className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-[var(--surface-container-low)]"
          >
            <img
              src="/logo.svg"
              alt="Nutrievolution"
              className="h-9 w-9 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <p className="font-display text-[17px] font-bold leading-tight tracking-tight text-[var(--on-surface)]">
                Nutrievolution
              </p>
              <p className="truncate text-[11px] font-medium text-[var(--on-surface-variant)]">
                Inteligencia nutricional
              </p>
            </div>
          </Link>

          {/* Navegación principal */}
          <nav aria-label="Navegación principal" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition-all duration-150 ${
                    isActive
                      ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-botanical"
                      : "text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)] hover:text-[var(--on-surface)]"
                  }`}
                >
                  <Icon className="h-[19px] w-[19px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.id === "ia-premium" && subscription.tier === "pro" && (
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-[var(--accent-container)] text-[var(--on-accent-container)]"
                      }`}
                    >
                      PRO
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bloque privacidad, racha y enlaces legales */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--on-primary-soft)]">
              {isCloudConnected ? (
                <>
                  <Cloud className="h-4 w-4 text-[var(--primary)]" />
                  <span className="truncate">Nube activa</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                  <span>100% privado local</span>
                </>
              )}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--on-surface-variant)]">
              {isCloudConnected && cloudUserEmail
                ? cloudUserEmail
                : "Tus registros y fotos viven en tu dispositivo. Exporta tu copia JSON cuando quieras."}
            </p>
            {streak.currentStreak > 0 && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--on-primary-soft)] tabular-nums">
                <span>Racha activa:</span>
                <span>
                  {streak.currentStreak}{" "}
                  {streak.currentStreak === 1 ? "día" : "días"}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-[11px] text-[var(--outline)]">
            <Link
              href="/legal/privacidad"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Privacidad
            </Link>
            <Link
              href="/legal/baja-cuenta"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Baja de cuenta
            </Link>
            <Link
              href="/legal/aviso-legal"
              className="hover:text-[var(--primary)] hover:underline"
            >
              Aviso legal
            </Link>
          </div>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex min-h-screen flex-col lg:pl-[240px]">
        {/* Header superior sticky */}
        <header className="sticky top-0 z-20 border-b border-[var(--outline-variant)] bg-[var(--background)]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6 lg:px-8">
            {/* Identidad compacta en móvil / título de vista en escritorio */}
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href="/" className="shrink-0 lg:hidden" aria-label="Inicio">
                <img
                  src="/logo.svg"
                  alt="Nutrievolution"
                  className="h-8 w-8 rounded-lg"
                />
              </Link>
              <div className="min-w-0">
                <h1 className="font-display text-[17px] font-bold leading-tight tracking-tight text-[var(--on-surface)] sm:text-[22px]">
                  <span className="sm:hidden">{resolvedShortTitle}</span>
                  <span className="hidden sm:inline">{resolvedTitle}</span>
                </h1>
                <p className="hidden text-[12px] text-[var(--on-surface-variant)] sm:block">
                  {resolvedSubtitle}
                </p>
              </div>
            </div>

            {/* Acciones contextuales de la pantalla */}
            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              {!headerActions && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] px-3 py-1.5 text-[11px] font-semibold text-[var(--on-surface-variant)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span className="hidden sm:inline">
                    {isCloudConnected ? "Sincronizado" : "Modo local"}
                  </span>
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Contenido principal */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Barra de navegación inferior flotante en móvil */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]/96 p-1.5 shadow-botanical-elevated backdrop-blur-md">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[44px] min-w-[68px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                    : "text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
                }`}
              >
                <Icon className="h-[20px] w-[20px]" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default AppShell;
