"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  LogIn,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ENABLE_REAL_PAYMENTS,
  FREE_MONTHLY_AI_LIMIT,
  activateFreeProTrial,
  cancelFreeProTrial,
  openStripeBillingPortal,
  startStripeCheckout,
} from "@/lib/billing";
import { useNutritionStore } from "@/lib/store";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

function computeDaysLeft(iso?: string): number | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  const diff = Math.ceil((end - Date.now()) / 86400000);
  return Math.max(0, diff);
}

function formatDateEs(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default function ProPlanCard() {
  const {
    hydrated,
    authHydrated,
    cloudUserEmail,
    cloudUserId,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    activateProSubscription,
    refreshSubscriptionStatus,
    refreshAiQuota,
  } = useNutritionStore();

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const trialExpired =
    isLoggedIn && !isProActive && Boolean(subscription.trialUsed);
  const trialEndLabel = formatDateEs(subscription.trialEndsAt);
  const trialDaysLeft = computeDaysLeft(subscription.trialEndsAt);

  const monthlyLimit = subscription.monthlyAiLimit || FREE_MONTHLY_AI_LIMIT;
  const usedCount = Math.min(aiUsage.count, monthlyLimit);
  const quotaPercent = isProActive
    ? 100
    : Math.min(100, Math.round((usedCount / Math.max(1, monthlyLimit)) * 100));

  async function handleActivateTrial() {
    if (!isLoggedIn) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await activateFreeProTrial();
      if (res.ok) {
        activateProSubscription({
          status: res.status === "active" ? "active" : "trialing",
          email: cloudUserEmail ?? undefined,
          userId: cloudUserId ?? undefined,
        });
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        await refreshAiQuota();
        setFeedback({
          type: "success",
          text: "¡Listo! Ya tienes Nutrievolution PRO activo durante 3 meses gratis sin tarjeta.",
        });
      } else {
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        setFeedback({
          type: "info",
          text:
            res.error ||
            "No se pudo activar la prueba gratuita de 3 meses en este momento.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelPro() {
    setFeedback(null);
    setLoading(true);
    try {
      if (ENABLE_REAL_PAYMENTS && subscription.provider === "stripe") {
        const res = await openStripeBillingPortal(
          subscription.stripeCustomerId,
          cloudUserEmail ?? undefined
        );
        if (res.url) {
          window.location.href = res.url;
          return;
        }
        setFeedback({
          type: "info",
          text:
            res.error ||
            "No se pudo abrir el portal de gestión de suscripción.",
        });
        return;
      }

      const res = await cancelFreeProTrial();
      if (res.ok) {
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        await refreshAiQuota();
        setFeedback({
          type: "success",
          text: "Suscripción PRO dada de baja. Tu cuenta ha vuelto al plan Gratis (5 análisis IA/mes).",
        });
      } else {
        setFeedback({
          type: "error",
          text: res.error || "No se pudo dar de baja el plan PRO.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRealPaymentUpgrade() {
    if (!cloudUserEmail || !ENABLE_REAL_PAYMENTS) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await startStripeCheckout(
        "monthly",
        cloudUserEmail,
        cloudUserId ?? undefined
      );
      if (res.url) {
        window.location.href = res.url;
        return;
      }
      setFeedback({
        type: "info",
        text: res.error || "Pasarela de pago pendiente de activar.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="pro-plan-heading"
      className="relative overflow-hidden rounded-3xl p-6 bg-gradient-to-br from-[#002D1E] via-[#00442D] to-[#00573A] text-white shadow-botanical-elevated border border-white/10 flex flex-col gap-5 animate-fade-up-delay-2"
    >
      <BotanicalCornerOrnament className="pointer-events-none absolute -top-4 -right-4 w-36 h-36 text-[#D9F2E4]/15" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-12 w-48 h-48 rounded-full bg-[#F59E0B]/15 blur-3xl"
      />

      {/* Cabecera del plan */}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#FDE68A] text-xs font-bold uppercase tracking-wider">
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            {isProActive ? "PRO Activo (3 meses gratis)" : "3 meses gratis sin tarjeta"}
          </span>
          <h2
            id="pro-plan-heading"
            className="font-display text-2xl font-semibold text-white mt-2 tracking-tight"
          >
            Nutrievolution <span className="italic text-[#FDE68A]">PRO</span>
          </h2>
        </div>

        {isProActive && (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE68A] text-[#002D1E] text-xs font-bold shrink-0 shadow-xs">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            PRO Activo
          </span>
        )}
      </div>

      {isProActive && (
        <div className="relative rounded-2xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/35 px-4 py-3 text-sm text-[#ECF7F1]">
          <p className="font-semibold text-white">
            Todas las funciones PRO están desbloqueadas
          </p>
          <p className="text-xs sm:text-sm text-[#D5EAE0] mt-0.5">
            {trialEndLabel
              ? `Prueba gratuita activa hasta el ${trialEndLabel}${
                  trialDaysLeft !== null ? ` (${trialDaysLeft} días restantes)` : ""
                }.`
              : `Análisis IA ilimitados y Coach semanal activos en tu cuenta (${cloudUserEmail}).`}
          </p>
        </div>
      )}

      {/* Oferta: 3 meses gratis sin tarjeta -> 1,99 €/mes */}
      {!isProActive && (
        <div className="relative rounded-2xl bg-white/12 border border-[#FDE68A]/35 p-4 flex flex-col gap-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="font-display text-3xl sm:text-4xl font-bold text-[#FDE68A]">
              3 meses gratis
            </span>
            <span className="text-sm font-semibold text-white">
              sin tarjeta
            </span>
          </div>
          <p className="text-sm text-[#E2F2E9] leading-snug">
            Después <strong className="text-white">1,99 €/mes</strong>.{" "}
            <strong className="text-[#FDE68A]">
              Cancelación gratuita en cualquier momento
            </strong>
            , sin permanencia.
          </p>
        </div>
      )}

      {/* Contador de cuota mensual */}
      <div className="relative glass-dark rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
          <span className="text-[#D5EAE0]">Tus análisis IA este mes</span>
          <span className="font-mono tabular-nums text-[#FDE68A]">
            {isProActive ? "Ilimitados" : `${usedCount} / ${monthlyLimit} usados`}
          </span>
        </div>
        <div
          className="h-2 rounded-full bg-white/15 overflow-hidden"
          role="progressbar"
          aria-valuenow={isProActive ? monthlyLimit : usedCount}
          aria-valuemin={0}
          aria-valuemax={monthlyLimit}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${quotaPercent}%`,
              backgroundColor:
                !isProActive && remainingAiAnalyses === 0 ? "#F59E0B" : "#6EE7B7",
            }}
          />
        </div>
        <p className="text-xs sm:text-sm text-[#C8E7D4]/95">
          {isProActive
            ? "Tienes análisis ilimitados de platos, etiquetas, Coach semanal y Análisis físico."
            : remainingAiAnalyses > 0
              ? `Te quedan ${remainingAiAnalyses} análisis gratis este mes.`
              : "Ya has gastado tus 5 análisis gratis de este mes."}
        </p>
      </div>

      {/* Beneficios */}
      <ul className="relative flex flex-col gap-2.5 text-sm text-[#ECF7F1]">
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Haz foto a tus platos o escríbelos con tus palabras sin límites.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Coach Semanal IA y Análisis Físico Corporal ilimitados.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            100% privado, sin anuncios y cancelación gratuita cuando quieras.
          </span>
        </li>
      </ul>

      {feedback && (
        <div
          role="status"
          className={`relative rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium border ${
            feedback.type === "error"
              ? "bg-[#FFDAD6] text-[#93000A] border-[#BA1A1A]/20"
              : feedback.type === "success"
                ? "bg-[#E6F4EC] text-[#003825] border-[#005036]/20"
                : "bg-white/10 text-white border-white/20"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!authReady ? (
        <div className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white/85 text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Comprobando estado de tu cuenta...</span>
        </div>
      ) : isProActive ? (
        <button
          type="button"
          onClick={handleCancelPro}
          disabled={loading}
          className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm sm:text-base transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ExternalLink className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
          )}
          <span>Dar de baja PRO</span>
        </button>
      ) : !isLoggedIn ? (
        <div className="relative flex flex-col gap-2">
          <Link
            href="/cuenta"
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Inicia sesión · 3 meses gratis sin tarjeta</span>
          </Link>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            Después 1,99 €/mes · Cancelación gratuita en cualquier momento
          </p>
        </div>
      ) : trialExpired ? (
        <div className="relative flex flex-col gap-2.5 rounded-2xl bg-white/10 border border-white/15 p-4 text-center">
          <p className="text-xs sm:text-sm text-[#FEF3C7] font-medium leading-relaxed">
            Tus 3 meses gratis ya han finalizado y tu cuenta volvió al plan
            Gratis (5 análisis IA/mes).{" "}
            {ENABLE_REAL_PAYMENTS
              ? "Puedes continuar con Nutrievolution PRO por 1,99 €/mes."
              : "Muy pronto podrás continuar con Nutrievolution PRO por 1,99 €/mes."}
          </p>
          {ENABLE_REAL_PAYMENTS && (
            <button
              type="button"
              onClick={handleRealPaymentUpgrade}
              disabled={loading}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-md hover:brightness-105 transition disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Continuar PRO por 1,99 €/mes</span>
            </button>
          )}
        </div>
      ) : (
        <div className="relative flex flex-col gap-2">
          <button
            type="button"
            onClick={handleActivateTrial}
            disabled={loading}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Activar 3 meses gratis sin tarjeta</span>
          </button>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            Sin datos bancarios · Después 1,99 €/mes · Cancela cuando quieras
          </p>
        </div>
      )}

      <div className="relative flex items-center justify-center gap-1.5 text-xs text-[#C8E7D4]/85">
        <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
        <span>Activación inmediata sin tarjeta y baja en 1 clic</span>
      </div>
    </section>
  );
}
