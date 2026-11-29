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
      className="bg-primary-soft/60 rounded-3xl p-6 border border-primary/20 shadow-botanical flex flex-col gap-5"
    >
      {/* Cabecera del plan */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            {isPro ? "Plan activo" : "Mejora tu precisión"}
          </span>
          <h2
            id="pro-plan-heading"
            className="font-display text-xl font-bold text-on-surface mt-0.5"
          >
            Nutrievolution PRO
          </h2>
        </div>

        <div className="text-right shrink-0">
          {isPro ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              PRO activo
            </span>
          ) : (
            <>
              <span className="font-display text-xl font-bold text-primary block tabular-nums">
                {interval === "yearly"
                  ? `${PRO_YEARLY_PRICE_EUR.toFixed(2).replace(".", ",")} €/año`
                  : `${PRO_MONTHLY_PRICE_EUR.toFixed(2).replace(".", ",")} €/mes`}
              </span>
              {interval === "yearly" ? (
                <span className="text-xs font-medium text-on-primary-soft">
                  3,33 €/mes · Ahorra 33%
                </span>
              ) : (
                <span className="text-xs text-on-surface-variant">
                  Sin permanencia
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Contador de cuota mensual */}
      <div className="bg-surface-lowest rounded-2xl p-4 border border-outline-variant/60 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-on-surface-variant">
            Cuota de análisis IA este mes
          </span>
          <span className="font-mono tabular-nums text-primary">
            {isPro
              ? "Ilimitados"
              : `${usedCount} / ${monthlyLimit} usados`}
          </span>
        </div>
        <div
          className="h-2 rounded-full bg-surface-container overflow-hidden"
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
                !isPro && remainingAiAnalyses === 0 ? "#B45309" : "#005036",
            }}
          />
        </div>
        <p className="text-xs text-on-surface-variant">
          {isPro
            ? "Disfrutas de análisis ilimitados de platos, etiquetas y Coach Semanal IA."
            : remainingAiAnalyses > 0
              ? `Te quedan ${remainingAiAnalyses} análisis gratuitos este mes.`
              : "Has completado tus 5 análisis gratuitos de este mes. Pasa a PRO para seguir analizando sin límites."}
        </p>
      </div>

      {/* Selector Mensual / Anual */}
      {!isPro && (
        <div
          className="grid grid-cols-2 gap-1.5 bg-surface-lowest p-1.5 rounded-full border border-outline-variant/70"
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
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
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
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <span>Anual · 39,99 €</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                interval === "yearly"
                  ? "bg-on-primary/20 text-on-primary"
                  : "bg-accent-container text-on-accent-container"
              }`}
            >
              -33%
            </span>
          </button>
        </div>
      )}

      {/* Beneficios */}
      <ul className="flex flex-col gap-2.5 text-sm text-on-surface">
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Análisis ilimitados por foto, lenguaje natural y etiquetas
            nutricionales.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Coach Nutricional Semanal IA con plan de acción adaptado a tus
            macros.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Desglose automático por ingrediente y ajuste proporcional al gramo.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-primary shrink-0 mt-0.5"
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
          className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
            feedback.type === "error"
              ? "bg-error-container text-on-error-container border-error/20"
              : feedback.type === "success"
                ? "bg-primary-soft text-on-primary-soft border-primary/20"
                : "bg-surface-lowest text-on-surface-variant border-outline-variant"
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
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface-lowest text-on-surface border border-outline-variant font-semibold text-sm hover:bg-surface-low transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ExternalLink className="w-4 h-4 text-primary" aria-hidden="true" />
          )}
          <span>Gestionar suscripción</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleUpgrade}
          disabled={loading}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:bg-primary-container transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {interval === "yearly"
              ? "Activar PRO Anual (39,99 €/año)"
              : "Activar PRO Mensual (4,99 €/mes)"}
          </span>
        </button>
      )}

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-on-surface-variant">
        <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
        <span>Pago seguro vía Stripe en web o Google Play en Android</span>
      </div>
    </section>
  );
}
