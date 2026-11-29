"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { BillingInterval } from "@/types/nutrition";
import {
  FREE_MONTHLY_AI_LIMIT,
  PRO_MONTHLY_PRICE_EUR,
  PRO_YEARLY_PRICE_EUR,
  getActiveBillingProvider,
  openStripeBillingPortal,
  startPlayBillingPurchase,
  startStripeCheckout,
} from "@/lib/billing";
import { useNutritionStore } from "@/lib/store";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

export default function ProPlanCard() {
  const {
    profile,
    subscription,
    aiUsage,
    remainingAiAnalyses,
    updateSubscription,
  } = useNutritionStore();

  const [interval, setInterval] = useState<BillingInterval>("yearly");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const isPro =
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const monthlyLimit = subscription.monthlyAiLimit || FREE_MONTHLY_AI_LIMIT;
  const usedCount = Math.min(aiUsage.count, monthlyLimit);
  const quotaPercent = isPro
    ? 100
    : Math.min(100, Math.round((usedCount / Math.max(1, monthlyLimit)) * 100));

  async function handleUpgrade() {
    setFeedback(null);
    setLoading(true);
    try {
      const provider = getActiveBillingProvider();
      if (provider === "google_play") {
        const res = await startPlayBillingPurchase(interval);
        if (res.ok) {
          updateSubscription({
            tier: "pro",
            status: "active",
            provider: "google_play",
            interval,
          });
          setFeedback({
            type: "success",
            text: "Suscripción Nutrievolution PRO activada con Google Play.",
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
        const res = await startStripeCheckout(interval, profile.email);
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
      const res = await openStripeBillingPortal();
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
      {/* Adorno botánico sutil y brillo cálido ámbar */}
      <BotanicalCornerOrnament className="pointer-events-none absolute -top-4 -right-4 w-36 h-36 text-[#D9F2E4]/15" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-12 w-48 h-48 rounded-full bg-[#F59E0B]/15 blur-3xl"
      />

      {/* Cabecera del plan */}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/35 text-[#FDE68A] text-[11px] font-semibold uppercase tracking-wider">
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            {isPro ? "Plan activo" : "Nutrición sin límites"}
          </span>
          <h2
            id="pro-plan-heading"
            className="font-display text-2xl font-semibold text-white mt-2 tracking-tight"
          >
            Nutrievolution <span className="italic text-[#FDE68A]">PRO</span>
          </h2>
        </div>

        <div className="text-right shrink-0">
          {isPro ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FDE68A] text-[#002D1E] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              PRO activo
            </span>
          ) : (
            <>
              <span className="font-display text-2xl font-bold text-white block tabular-nums">
                {interval === "yearly"
                  ? `${PRO_YEARLY_PRICE_EUR.toFixed(2).replace(".", ",")} €`
                  : `${PRO_MONTHLY_PRICE_EUR.toFixed(2).replace(".", ",")} €`}
              </span>
              <span className="text-xs font-medium text-[#C8E7D4]">
                {interval === "yearly"
                  ? "al año · 3,33 €/mes"
                  : "al mes · sin permanencia"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Contador de cuota mensual en cristal oscuro */}
      <div className="relative glass-dark rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-[#D5EAE0]">Cuota de análisis IA este mes</span>
          <span className="font-mono tabular-nums text-[#FDE68A]">
            {isPro ? "Ilimitados" : `${usedCount} / ${monthlyLimit} usados`}
          </span>
        </div>
        <div
          className="h-2 rounded-full bg-white/15 overflow-hidden"
          role="progressbar"
          aria-valuenow={isPro ? monthlyLimit : usedCount}
          aria-valuemin={0}
          aria-valuemax={monthlyLimit}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${quotaPercent}%`,
              backgroundColor:
                !isPro && remainingAiAnalyses === 0 ? "#F59E0B" : "#6EE7B7",
            }}
          />
        </div>
        <p className="text-xs text-[#C8E7D4]/90">
          {isPro
            ? "Disfrutas de análisis ilimitados de platos, etiquetas y Coach Semanal IA."
            : remainingAiAnalyses > 0
              ? `Te quedan ${remainingAiAnalyses} análisis gratuitos este mes.`
              : "Has completado tus 5 análisis gratuitos este mes. Activa PRO para analizar sin límites."}
        </p>
      </div>

      {/* Selector Mensual / Anual */}
      {!isPro && (
        <div
          className="relative grid grid-cols-2 gap-1.5 bg-white/10 p-1.5 rounded-full border border-white/15"
          role="radiogroup"
          aria-label="Frecuencia de suscripción"
        >
          <button
            type="button"
            role="radio"
            aria-checked={interval === "monthly"}
            onClick={() => setInterval("monthly")}
            className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer ${
              interval === "monthly"
                ? "bg-white text-[#003221] shadow-sm"
                : "text-white/80 hover:text-white"
            }`}
          >
            Mensual · 4,99 €
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={interval === "yearly"}
            onClick={() => setInterval("yearly")}
            className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer ${
              interval === "yearly"
                ? "bg-white text-[#003221] shadow-sm"
                : "text-white/80 hover:text-white"
            }`}
          >
            <span>Anual · 39,99 €</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                interval === "yearly"
                  ? "bg-[#FEF3C7] text-[#78350F]"
                  : "bg-[#F59E0B]/25 text-[#FDE68A]"
              }`}
            >
              -33%
            </span>
          </button>
        </div>
      )}

      {/* Beneficios */}
      <ul className="relative flex flex-col gap-2.5 text-sm text-[#ECF7F1]">
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Análisis ilimitados por foto, texto natural y etiquetas
            nutricionales.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Coach Nutricional Semanal IA con plan de acción adaptado a tus
            macros.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Desglose automático por ingrediente y ajuste proporcional al gramo.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Privacidad total sin anuncios y cancelación en 1 clic cuando
            quieras.
          </span>
        </li>
      </ul>

      {feedback && (
        <div
          role="status"
          className={`relative rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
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

      {isPro ? (
        <button
          type="button"
          onClick={handleManageBilling}
          disabled={loading}
          className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ExternalLink className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
          )}
          <span>Gestionar suscripción</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleUpgrade}
          disabled={loading}
          className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {interval === "yearly"
              ? "Activar PRO Anual · 39,99 €/año"
              : "Activar PRO Mensual · 4,99 €/mes"}
          </span>
        </button>
      )}

      <div className="relative flex items-center justify-center gap-1.5 text-[11px] text-[#C8E7D4]/85">
        <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
        <span>Pago seguro vía Stripe en web o Google Play en Android</span>
      </div>
    </section>
  );
}
