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
  FREE_MONTHLY_AI_LIMIT,
  getActiveBillingProvider,
  openStripeBillingPortal,
  startPlayBillingPurchase,
  startStripeCheckout,
} from "@/lib/billing";
import { useNutritionStore } from "@/lib/store";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

export default function ProPlanCard() {
  const {
    hydrated,
    authHydrated,
    cloudUserEmail,
    cloudUserId,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    updateSubscription,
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

  const monthlyLimit = subscription.monthlyAiLimit || FREE_MONTHLY_AI_LIMIT;
  const usedCount = Math.min(aiUsage.count, monthlyLimit);
  const quotaPercent = isProActive
    ? 100
    : Math.min(100, Math.round((usedCount / Math.max(1, monthlyLimit)) * 100));

  async function handleUpgrade() {
    if (!cloudUserEmail) return;
    setFeedback(null);
    setLoading(true);
    try {
      const provider = getActiveBillingProvider();
      if (provider === "google_play") {
        const res = await startPlayBillingPurchase("monthly");
        if (res.ok) {
          updateSubscription({
            tier: "pro",
            status: "active",
            provider: "google_play",
            interval: "monthly",
          });
          setFeedback({
            type: "success",
            text: "¡Listo! Ya tienes Nutrievolution PRO activo con Google Play.",
          });
        } else {
          setFeedback({
            type: "error",
            text:
              res.error ||
              "No se pudo completar la suscripción en Google Play.",
          });
        }
      } else {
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
          text:
            res.error ||
            "La pasarela de pago Stripe está pendiente de activar en el servidor.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleManageBilling() {
    setFeedback(null);
    setLoading(true);
    try {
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
            {isProActive ? "Plan activo" : "Oferta de lanzamiento · -67%"}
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
            Nutrievolution PRO Activo
          </span>
        )}
      </div>

      {isProActive && (
        <div className="relative rounded-2xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/35 px-4 py-3 text-sm text-[#ECF7F1]">
          <p className="font-semibold text-white">
            Todas las funciones PRO están desbloqueadas
          </p>
          <p className="text-xs sm:text-sm text-[#D5EAE0] mt-0.5">
            Análisis IA ilimitados, lector de etiquetas y Coach semanal activos
            en tu cuenta ({cloudUserEmail}).
          </p>
        </div>
      )}

      {/* Bloque destacado de oferta de lanzamiento */}
      {!isProActive && (
        <div className="relative rounded-2xl bg-white/12 border border-[#FDE68A]/35 p-4 flex flex-col gap-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="font-display text-4xl font-bold text-[#FDE68A] tabular-nums">
              0,99 €
            </span>
            <span className="text-sm font-semibold text-white">
              / mes los 3 primeros meses
            </span>
            <span className="text-xs font-mono text-[#C8E7D4] line-through tabular-nums">
              2,99 €/mes
            </span>
          </div>
          <p className="text-sm text-[#E2F2E9] leading-snug">
            Después <strong className="text-white">2,99 €/mes</strong>.{" "}
            <strong className="text-[#FDE68A]">
              Cancelación gratuita en cualquier momento
            </strong>{" "}
            en 1 clic, sin permanencia.
          </p>
        </div>
      )}

      {/* Contador de cuota mensual en cristal oscuro */}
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
            ? "Tienes análisis ilimitados de platos, etiquetas y Coach Semanal IA."
            : remainingAiAnalyses > 0
              ? `Te quedan ${remainingAiAnalyses} análisis gratis este mes.`
              : "Ya has gastado tus 5 análisis gratis de este mes. Pasa a PRO por 0,99 €/mes."}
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
            Coach Semanal IA que analiza tu semana y te da 3 pasos claros.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Lector automático de etiquetas nutricionales y ajuste al gramo.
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
          onClick={handleManageBilling}
          disabled={loading}
          className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm sm:text-base transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ExternalLink className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
          )}
          <span>Gestionar o cancelar suscripción</span>
        </button>
      ) : !isLoggedIn ? (
        <div className="relative flex flex-col gap-2">
          <Link
            href="/cuenta"
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Inicia sesión para activar PRO (0,99 €/mes)</span>
          </Link>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            Necesitas tu cuenta gratuita para vincular tu suscripción PRO
          </p>
        </div>
      ) : (
        <div className="relative flex flex-col gap-2">
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={loading}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Probar PRO por 0,99 €/mes</span>
          </button>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            3 primeros meses a 0,99 €/mes · Luego 2,99 €/mes · Cancela gratis
            cuando quieras
          </p>
        </div>
      )}

      <div className="relative flex items-center justify-center gap-1.5 text-xs text-[#C8E7D4]/85">
        <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
        <span>Pago seguro con Stripe en web o Google Play en Android</span>
      </div>
    </section>
  );
}
