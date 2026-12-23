"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2, ShieldCheck, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export const COOKIE_CONSENT_KEY = "nutrievolution_cookie_consent_v1";
export const OPEN_COOKIE_SETTINGS_EVENT = "nutrievolution:open-cookie-settings";

export interface CookiePreferences {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

export function openCookieSettingsModal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  }
}

export function readCookieConsent(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    if (typeof parsed.preferences !== "boolean") return null;
    return {
      necessary: true,
      preferences: parsed.preferences,
      analytics: Boolean(parsed.analytics),
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent(
  prefs: Omit<CookiePreferences, "necessary" | "updatedAt">
): CookiePreferences {
  const payload: CookiePreferences = {
    necessary: true,
    preferences: prefs.preferences,
    analytics: prefs.analytics,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota en modo privado estricto
  }
  return payload;
}

export function CookieBanner() {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const [mounted, setMounted] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [preferencesEnabled, setPreferencesEnabled] = useState(true);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = readCookieConsent();
    if (!saved) {
      setShowBanner(true);
    } else {
      setPreferencesEnabled(saved.preferences);
      setAnalyticsEnabled(saved.analytics);
    }

    const handleOpenSettings = () => {
      const current = readCookieConsent();
      if (current) {
        setPreferencesEnabled(current.preferences);
        setAnalyticsEnabled(current.analytics);
      }
      setShowModal(true);
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => {
      window.removeEventListener(
        OPEN_COOKIE_SETTINGS_EVENT,
        handleOpenSettings
      );
    };
  }, []);

  const handleAcceptAll = useCallback(() => {
    saveCookieConsent({ preferences: true, analytics: true });
    setPreferencesEnabled(true);
    setAnalyticsEnabled(true);
    setShowBanner(false);
    setShowModal(false);
  }, []);

  const handleNecessaryOnly = useCallback(() => {
    saveCookieConsent({ preferences: false, analytics: false });
    setPreferencesEnabled(false);
    setAnalyticsEnabled(false);
    setShowBanner(false);
    setShowModal(false);
  }, []);

  const handleSaveCustom = useCallback(() => {
    saveCookieConsent({
      preferences: preferencesEnabled,
      analytics: analyticsEnabled,
    });
    setShowBanner(false);
    setShowModal(false);
  }, [preferencesEnabled, analyticsEnabled]);

  if (!mounted) return null;

  return (
    <>
      {showBanner && !showModal && (
        <aside
          role="dialog"
          aria-label={tr(
            "Aviso de cookies y privacidad",
            "Cookies and privacy notice"
          )}
          className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl border border-outline-variant/80 bg-surface-lowest/98 p-4 shadow-[0_10px_32px_rgba(24,29,26,0.12)] backdrop-blur-md md:bottom-5 md:p-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Cookie className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm font-semibold text-on-surface">
                {tr(
                  "Tu privacidad y el uso de cookies en Nutrievolution",
                  "Your privacy and cookies on Nutrievolution"
                )}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                {tr(
                  "Utilizamos almacenamiento técnico imprescindible para guardar tu diario nutricional en tu dispositivo y mantener tu sesión. No usamos cookies publicitarias ni vendemos tus datos. Puedes consultar nuestra ",
                  "We use essential technical storage to save your nutrition diary on your device and keep your session active. We never use advertising cookies or sell your data. Read our "
                )}
                <Link
                  href="/legal/cookies"
                  className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                >
                  {tr("Política de Cookies", "Cookie Policy")}
                </Link>
                .
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {tr("Aceptar todas", "Accept all")}
                </button>
                <button
                  type="button"
                  onClick={handleNecessaryOnly}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container"
                >
                  {tr("Solo necesarias", "Necessary only")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-soft"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr("Configurar", "Settings")}
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/40 p-3 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-outline-variant/80 bg-surface-lowest p-5 shadow-[0_20px_48px_rgba(24,29,26,0.18)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="cookie-modal-title"
                    className="font-display text-lg font-bold text-on-surface"
                  >
                    {tr(
                      "Configurar cookies y almacenamiento",
                      "Cookie & storage preferences"
                    )}
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    {tr(
                      "Cumplimiento RGPD y LSSI-CE (España)",
                      "GDPR & EU privacy compliant"
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label={tr(
                  "Cerrar configuración de cookies",
                  "Close cookie settings"
                )}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-on-surface-variant transition hover:bg-surface-container hover:text-on-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-outline-variant/70 bg-surface-low/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      {tr(
                        "Almacenamiento técnico (necesario)",
                        "Technical storage (required)"
                      )}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                      {tr(
                        "Imprescindible para guardar tu diario en este dispositivo, mantener tu sesión si inicias cuenta y recordar esta elección.",
                        "Essential to store your diary on this device, keep your account session signed in, and remember this choice."
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-on-primary-soft">
                    {tr("Siempre activo", "Always on")}
                  </span>
                </div>
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-outline-variant/70 bg-surface-lowest p-4 transition hover:bg-surface-low/50">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    {tr("Preferencias de interfaz", "Interface preferences")}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                    {tr(
                      "Recuerda tu idioma, filtros recientes de alimentos, unidad preferida y vista habitual de gráficas.",
                      "Remembers your language, recent food filters, preferred units, and chart view."
                    )}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferencesEnabled}
                  onChange={(e) => setPreferencesEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-outline accent-primary"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-outline-variant/70 bg-surface-lowest p-4 transition hover:bg-surface-low/50">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    {tr("Métricas técnicas anónimas", "Anonymous technical metrics")}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                    {tr(
                      "Nos ayuda a detectar errores de carga y mejorar el rendimiento sin identificarte ni compartir datos con terceros publicitarios.",
                      "Helps us spot loading issues and improve performance without identifying you or sharing data with advertisers."
                    )}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-outline accent-primary"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <button
                type="button"
                onClick={handleNecessaryOnly}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container"
              >
                {tr("Solo necesarias", "Necessary only")}
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-primary/25 bg-primary-soft px-4 py-2 text-xs font-semibold text-on-primary-soft transition hover:bg-secondary-container"
              >
                {tr("Guardar preferencias", "Save preferences")}
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
              >
                {tr("Aceptar todas", "Accept all")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CookieBanner;
