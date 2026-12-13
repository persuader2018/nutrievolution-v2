"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Detecta si la app se está ejecutando dentro de la app nativa Android
 * instalada desde Google Play (Capacitor / Android WebView / puente Health Connect).
 */
export function detectNativeAndroidApp(): boolean {
  if (typeof window === "undefined") return false;

  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    NutrievolutionHealth?: unknown;
  };

  const isNativeCapacitor = Boolean(win.Capacitor?.isNativePlatform?.());
  const isAndroidWebView =
    typeof navigator !== "undefined" && navigator.userAgent.includes("wv");
  const isAndroidReferrer =
    typeof document !== "undefined" &&
    document.referrer.startsWith("android-app://");
  const hasNativeBridge = Boolean(win.NutrievolutionHealth);

  return (
    isNativeCapacitor ||
    isAndroidWebView ||
    isAndroidReferrer ||
    hasNativeBridge
  );
}

const subscribeNoop = () => () => {};
const getServerSnapshot = () => false;

/**
 * Hook React seguro para hidratación que indica si el usuario está dentro
 * de la app Android instalada (Google Play / Capacitor) y sincroniza la clase
 * `is-native-app` en `<html>`.
 */
export function useIsNativeAndroidApp(): boolean {
  const isNative = useSyncExternalStore(
    subscribeNoop,
    detectNativeAndroidApp,
    getServerSnapshot
  );

  useEffect(() => {
    if (isNative) {
      document.documentElement.classList.add("is-native-app");
    }
  }, [isNative]);

  return isNative;
}
