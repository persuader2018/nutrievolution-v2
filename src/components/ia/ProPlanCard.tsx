"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  FREE_MONTHLY_AI_LIMIT,
  PLAY_STORE_APP_URL,
  PLAY_SUBSCRIPTIONS_MANAGE_URL,
  activateFreeProTrial,
  cancelFreeProTrial,
  isNativePlayBillingAvailable,
  restoreNativePlayBillingPurchases,
  startNativePlayBillingPurchase,
} from "@/lib/billing";
import { useI18n } from "@/lib/i18n";
import { useNutritionStore } from "@/lib/store";
import { BotanicalCornerOrnament } from "@/components/illustrations/BotanicalArt";

function computeDaysLeft(iso?: string): number | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}

function formatDateLocalized(iso: string | undefined, locale: "es" | "en"): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default function ProPlanCard() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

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
  const [restoring, setRestoring] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const authReady = hydrated && authHydrated;
  const isLoggedIn = Boolean(cloudUserEmail || cloudUserId);
  const nativePlayAvailable = hydrated && isNativePlayBillingAvailable();
  const isProActive =
    isLoggedIn &&
    subscription.tier === "pro" &&
    (subscription.status === "active" || subscription.status === "trialing");

  const trialExpired =
    isLoggedIn && !isProActive && Boolean(subscription.trialUsed);
  const trialEndLabel = formatDateLocalized(subscription.trialEndsAt, locale);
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
          text: tr(
            "¡Listo! Ya tienes Nutrievolution PRO activo durante 3 meses gratis sin tarjeta.",
            "All set! Nutrievolution PRO is now active for 3 free months with no card needed."
          ),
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
            tr(
              "No se pudo activar la prueba gratuita de 3 meses en este momento.",
              "Could not activate the 3-month free trial right now."
            ),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleNativePlayPurchase() {
    if (!isLoggedIn) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await startNativePlayBillingPurchase();
      if (res.ok) {
        activateProSubscription({
          status: "active",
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
          text: tr(
            "¡Listo! Nutrievolution PRO activado en Google Play.",
            "All set! Nutrievolution PRO activated on Google Play."
          ),
        });
      } else if (!res.canceled) {
        setFeedback({
          type: "error",
          text:
            res.error ||
            tr(
              "No se pudo completar la suscripción en Google Play.",
              "Could not complete the Google Play subscription."
            ),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRestorePlay() {
    if (!isLoggedIn) return;
    setFeedback(null);
    setRestoring(true);
    try {
      const res = await restoreNativePlayBillingPurchases();
      await refreshSubscriptionStatus(
        cloudUserEmail ?? undefined,
        cloudUserId ?? undefined
      );
      await refreshAiQuota();
      setFeedback({
        type: res.ok && res.active ? "success" : "info",
        text:
          res.ok && res.active
            ? tr(
                "¡Compra restaurada! Nutrievolution PRO está activo.",
                "Purchase restored! Nutrievolution PRO is active."
              )
            : res.error ||
              tr(
                "No se encontraron compras activas en Google Play.",
                "No active Google Play purchases were found."
              ),
      });
    } finally {
      setRestoring(false);
    }
  }

  async function handleCancelTrial() {
    setFeedback(null);
    setLoading(true);
    try {
      const res = await cancelFreeProTrial();
      if (res.ok) {
        await refreshSubscriptionStatus(
          cloudUserEmail ?? undefined,
          cloudUserId ?? undefined
        );
        await refreshAiQuota();
        setFeedback({
          type: "success",
          text: tr(
            "Suscripción PRO dada de baja. Tu cuenta ha vuelto al plan Gratis (5 análisis IA/mes).",
            "PRO subscription canceled. Your account is back on the Free plan (5 AI analyses/month)."
          ),
        });
      } else {
        setFeedback({
          type: "error",
          text:
            res.error ||
            tr(
              "No se pudo dar de baja el plan PRO.",
              "Could not cancel the PRO plan."
            ),
        });
      }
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
            {isProActive
              ? tr("PRO Activo", "PRO Active")
              : trialExpired
                ? tr("1,99 €/mes · Google Play", "€1.99/mo · Google Play")
                : tr("3 meses gratis sin tarjeta", "3 months free · no card")}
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
            {tr("PRO Activo", "PRO Active")}
          </span>
        )}
      </div>

      {isProActive && (
        <div className="relative rounded-2xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/35 px-4 py-3 text-sm text-[#ECF7F1]">
          <p className="font-semibold text-white">
            {tr(
              "Todas las funciones PRO están desbloqueadas",
              "All PRO features are unlocked"
            )}
          </p>
          <p className="text-xs sm:text-sm text-[#D5EAE0] mt-0.5">
            {trialEndLabel
              ? tr(
                  `Prueba gratuita activa hasta el ${trialEndLabel}${
                    trialDaysLeft !== null ? ` (${trialDaysLeft} días restantes)` : ""
                  }.`,
                  `Free trial active until ${trialEndLabel}${
                    trialDaysLeft !== null ? ` (${trialDaysLeft} days left)` : ""
                  }.`
                )
              : tr(
                  `Análisis IA ilimitados activos en tu cuenta (${cloudUserEmail}).`,
                  `Unlimited AI analyses active on your account (${cloudUserEmail}).`
                )}
          </p>
        </div>
      )}

      {!isProActive && (
        <div className="relative rounded-2xl bg-white/12 border border-[#FDE68A]/35 p-4 flex flex-col gap-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="font-display text-2xl sm:text-3xl font-bold text-[#FDE68A]">
              {trialExpired
                ? tr("1,99 €/mes", "€1.99/mo")
                : tr("3 meses gratis", "3 months free")}
            </span>
            {!trialExpired && (
              <span className="text-sm font-semibold text-white">
                {tr("sin tarjeta", "no card needed")}
              </span>
            )}
          </div>
          <p className="text-sm text-[#E2F2E9] leading-snug">
            {trialExpired
              ? tr(
                  "Suscríbete en la app de Google Play y cancela cuando quieras.",
                  "Subscribe in the Google Play app and cancel anytime."
                )
              : tr(
                  "Después 1,99 €/mes. Cancelación gratuita en cualquier momento, sin permanencia.",
                  "Then €1.99/month. Free cancellation anytime, no lock-in."
                )}
          </p>
        </div>
      )}

      {/* Contador de cuota mensual */}
      <div className="relative glass-dark rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
          <span className="text-[#D5EAE0]">
            {tr("Tus análisis IA este mes", "Your AI analyses this month")}
          </span>
          <span className="font-mono tabular-nums text-[#FDE68A]">
            {isProActive
              ? tr("Ilimitados", "Unlimited")
              : tr(
                  `${usedCount} / ${monthlyLimit} usados`,
                  `${usedCount} / ${monthlyLimit} used`
                )}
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
            ? tr(
                "Tienes análisis ilimitados de platos, etiquetas y Análisis físico.",
                "You have unlimited dish scans, label scans, and AI Body Analysis."
              )
            : remainingAiAnalyses > 0
              ? tr(
                  `Te quedan ${remainingAiAnalyses} análisis gratis este mes.`,
                  `You have ${remainingAiAnalyses} free analyses left this month.`
                )
              : tr(
                  "Ya has gastado tus 5 análisis gratis de este mes.",
                  "You have used your 5 free analyses this month."
                )}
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
            {tr(
              "Haz foto a tus platos o escríbelos con tus palabras sin límites.",
              "Snap a photo of your meals or describe them in plain words with no limits."
            )}
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            {tr(
              "Lector de etiquetas y Análisis Físico Corporal IA ilimitados.",
              "Unlimited nutrition label reader and AI Body Progress Analysis."
            )}
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            {tr(
              "100% privado, sin anuncios y cancelación gratuita cuando quieras.",
              "100% private, ad-free, and free cancellation anytime."
            )}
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
          <span>{tr("Comprobando cuenta...", "Checking account...")}</span>
        </div>
      ) : isProActive ? (
        subscription.provider === "google_play" || nativePlayAvailable ? (
          <a
            href={PLAY_SUBSCRIPTIONS_MANAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm sm:text-base transition-all"
          >
            <ExternalLink className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
            <span>{tr("Gestionar en Google Play", "Manage on Google Play")}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={handleCancelTrial}
            disabled={loading}
            className="relative w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm sm:text-base transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{tr("Dar de baja PRO", "Cancel PRO")}</span>
          </button>
        )
      ) : !isLoggedIn ? (
        <div className="relative flex flex-col gap-2">
          <Link
            href="/cuenta"
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm sm:text-base shadow-lg hover:brightness-105 transition-all duration-150"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>
              {tr(
                "Inicia sesión · 3 meses gratis",
                "Sign in · 3 free months"
              )}
            </span>
          </Link>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            {tr(
              "Después 1,99 €/mes · Cancelación gratuita en cualquier momento",
              "Then €1.99/month · Free cancellation anytime"
            )}
          </p>
        </div>
      ) : nativePlayAvailable ? (
        <div className="relative flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleNativePlayPurchase}
            disabled={loading}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-lg hover:brightness-105 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {trialExpired
                ? tr(
                    "Suscribirse por 1,99 €/mes en Google Play",
                    "Subscribe for €1.99/month on Google Play"
                  )
                : tr(
                    "Activar 3 meses gratis en Google Play",
                    "Activate 3 free months on Google Play"
                  )}
            </span>
          </button>
          <button
            type="button"
            onClick={handleRestorePlay}
            disabled={restoring}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${restoring ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>
              {tr("Restaurar compra de Google Play", "Restore Google Play purchase")}
            </span>
          </button>
        </div>
      ) : trialExpired ? (
        <div className="relative flex flex-col gap-2.5 rounded-2xl bg-white/10 border border-white/15 p-4 text-center">
          <p className="text-xs sm:text-sm text-[#FEF3C7] font-medium leading-relaxed">
            {tr(
              "Ya has disfrutado tus 3 meses gratis. Suscríbete desde la app de Google Play por 1,99 €/mes.",
              "You already used your 3 free months. Subscribe in the Google Play app for €1.99/month."
            )}
          </p>
          <a
            href={PLAY_STORE_APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FDE68A] to-[#FBBF24] text-[#002D1E] font-bold text-sm shadow-md hover:brightness-105 transition"
          >
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {tr(
                "Suscribirse por 1,99 €/mes en la app de Google Play",
                "Subscribe for €1.99/month in the Google Play app"
              )}
            </span>
          </a>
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
            <span>
              {tr(
                "Activar 3 meses gratis sin tarjeta",
                "Activate 3 free months · no card"
              )}
            </span>
          </button>
          <p className="text-center text-xs text-[#E2F2E9]/90 font-medium">
            {tr(
              "Sin datos bancarios · Después 1,99 €/mes · Cancela cuando quieras",
              "No card needed · Then €1.99/month · Cancel anytime"
            )}
          </p>
        </div>
      )}

      <div className="relative flex items-center justify-center gap-1.5 text-xs text-[#C8E7D4]/85">
        <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
        <span>
          {tr(
            "Suscripción gestionada con Google Play · Cancelación en 1 clic",
            "Subscription managed via Google Play · 1-click cancellation"
          )}
        </span>
      </div>
    </section>
  );
}
