"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2, ShieldCheck, X } from "lucide-react";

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
          aria-label="Aviso de cookies y privacidad"
          className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl border border-outline-variant/80 bg-surface-lowest/98 p-4 shadow-[0_10px_32px_rgba(24,29,26,0.12)] backdrop-blur-md md:bottom-5 md:p-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Cookie className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm font-semibold text-on-surface">
                Tu privacidad y el uso de cookies en Nutrievolution
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                Utilizamos almacenamiento técnico imprescindible para guardar tu
                diario nutricional en tu dispositivo y mantener tu sesión. No
                usamos cookies publicitarias ni vendemos tus datos. Puedes
                consultar nuestra{" "}
                <Link
                  href="/legal/cookies"
                  className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                >
                  Política de Cookies
                </Link>
                .
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Aceptar todas
                </button>
                <button
                  type="button"
                  onClick={handleNecessaryOnly}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-outline-variant bg-surface-low px-4 py-2 text-xs font-semibold text-on-surface transition hover:bg-surface-container"
                >
                  Solo necesarias
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-soft"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Configurar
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
                    Configurar cookies y almacenamiento
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Cumplimiento RGPD y LSSI-CE (España)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Cerrar configuración de cookies"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-on-surface-variant transition hover:bg-surface-container hover:text-on-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {/* Técnicas necesarias */}
              <div className="rounded-2xl border border-outline-variant/70 bg-surface-low/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      Cookies y almacenamiento técnico (necesarias)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                      Imprescindibles para guardar tu diario en local
                      (IndexedDB/localStorage), tu sesión si inicias cuenta y
                      recordar esta elección.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-on-primary-soft">
                    Siempre activas
                  </span>
                </div>
              </div>

              {/* Preferencias */}
              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-outline-variant/70 bg-surface-lowest p-4 transition hover:bg-surface-low/50">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    Preferencias de interfaz
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                    Recuerda tus filtros recientes de alimentos, unidad de
                    medida preferida y vista habitual de gráficas.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferencesEnabled}
                  onChange={(e) => setPreferencesEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-outline accent-primary"
                />
              </label>

              {/* Analítica agregada */}
              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-outline-variant/70 bg-surface-lowest p-4 transition hover:bg-surface-low/50">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    Métricas técnicas anónimas
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                    Nos ayuda a detectar errores de carga y mejorar el
                    rendimiento de la app sin identificarte ni compartir datos
                    con terceros publicitarios.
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
                Solo necesarias
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-primary/25 bg-primary-soft px-4 py-2 text-xs font-semibold text-on-primary-soft transition hover:bg-secondary-container"
              >
                Guardar preferencias
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-container"
              >
                Aceptar todas
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CookieBanner;
