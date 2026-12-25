"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function completeOAuth() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) {
          setStatus("error");
          setErrorMessage(t("auth.callbackError"));
        }
        return;
      }

      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const queryType = url.searchParams.get("type");
        const nextParam = url.searchParams.get("next");
        const oauthError =
          url.searchParams.get("error_description") ||
          url.searchParams.get("error");

        if (oauthError) {
          throw new Error(oauthError);
        }

        let isRecovery =
          queryType === "recovery" || nextParam === "/auth/reset-password";

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (window.location.hash) {
          const hashParams = new URLSearchParams(
            window.location.hash.replace(/^#/, "")
          );
          if (hashParams.get("type") === "recovery") {
            isRecovery = true;
          }
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) throw error;
          }
        }

        // Esperar confirmación breve de sesión antes de redirigir
        await supabase.auth.getSession();

        if (!active) return;
        setStatus("success");
        setTimeout(() => {
          router.replace(isRecovery ? "/auth/reset-password" : "/diario");
        }, 500);
      } catch (err) {
        if (!active) return;
        setStatus("error");
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : t("auth.callbackError")
        );
      }
    }

    void completeOAuth();
    return () => {
      active = false;
    };
  }, [router, t]);

  return (
    <div className="mobile-safe-top min-h-screen bg-background text-on-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-surface-lowest p-8 text-center shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60">
        {status === "loading" && (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="font-display text-lg font-bold text-on-surface">
              {t("auth.callbackLoading")}
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="flex flex-col items-center gap-4">
            <CheckCircle2 className="h-10 w-10 text-primary" />
            <p className="font-display text-lg font-bold text-on-surface">
              {t("auth.callbackSuccess")}
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-4">
            <AlertCircle className="h-10 w-10 text-error" />
            <p className="font-display text-lg font-bold text-on-surface">
              {t("auth.callbackError")}
            </p>
            {errorMessage && (
              <p className="text-sm text-on-surface-variant">{errorMessage}</p>
            )}
            <Link
              href="/cuenta"
              className="mt-2 inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-sm hover:bg-primary-container transition-colors"
            >
              {t("auth.backToAccount")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
