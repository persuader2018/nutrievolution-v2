"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  const [phase, setPhase] = useState<
    "verifying" | "ready" | "success" | "invalid"
  >("verifying");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      setPhase("invalid");
      setErrorMessage(
        tr(
          "El servicio de cuentas no está disponible en este momento.",
          "Account service is currently unavailable."
        )
      );
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        event === "PASSWORD_RECOVERY" ||
        (event === "SIGNED_IN" && session)
      ) {
        setPhase((prev) => (prev === "success" ? "success" : "ready"));
      }
    });

    async function verifyRecoveryLink() {
      if (!supabase) return;
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const tokenHash = url.searchParams.get("token_hash");
        const type = url.searchParams.get("type");
        const linkError =
          url.searchParams.get("error_description") ||
          url.searchParams.get("error");

        if (linkError) {
          throw new Error(linkError);
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          if (!active) return;
          setPhase("ready");
          return;
        }

        if (tokenHash && type === "recovery") {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });
          if (error) throw error;
          if (!active) return;
          setPhase("ready");
          return;
        }

        if (window.location.hash) {
          const hashParams = new URLSearchParams(
            window.location.hash.replace(/^#/, "")
          );
          const hashError =
            hashParams.get("error_description") || hashParams.get("error");
          if (hashError) throw new Error(hashError);

          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) throw error;
            if (!active) return;
            setPhase("ready");
            return;
          }
        }

        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (data.session) {
          setPhase("ready");
        } else {
          setPhase("invalid");
          setErrorMessage(
            tr(
              "El enlace de recuperación ha caducado o no es válido. Solicita uno nuevo desde Tu cuenta.",
              "This recovery link has expired or is invalid. Please request a new one from Your account."
            )
          );
        }
      } catch (err) {
        if (!active) return;
        setPhase("invalid");
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : tr(
                "No pudimos validar el enlace de recuperación. Solicita uno nuevo desde Tu cuenta.",
                "We could not validate this recovery link. Please request a new one from Your account."
              )
        );
      }
    }

    void verifyRecoveryLink();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");

    if (newPassword.length < 6) {
      setErrorMessage(
        tr(
          "La nueva contraseña debe tener al menos 6 caracteres.",
          "Your new password must be at least 6 characters long."
        )
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(
        tr(
          "Las contraseñas no coinciden.",
          "Passwords do not match."
        )
      );
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage(
        tr(
          "El servicio de cuentas no está disponible en este momento.",
          "Account service is currently unavailable."
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      setPhase("success");
      setNewPassword("");
      setConfirmPassword("");
      window.setTimeout(() => {
        router.replace("/cuenta");
      }, 1500);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : tr(
              "No se pudo actualizar la contraseña. Inténtalo de nuevo.",
              "Could not update your password. Please try again."
            )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mobile-safe-top min-h-screen bg-background text-on-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-surface-lowest p-6 sm:p-8 shadow-[var(--shadow-card)] ring-1 ring-outline-variant/60">
        {phase === "verifying" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <Loader2 className="h-9 w-9 animate-spin text-primary" />
            <p className="font-display text-lg font-bold text-on-surface">
              {tr("Verificando enlace...", "Verifying link...")}
            </p>
            <p className="text-sm text-on-surface-variant">
              {tr(
                "Un momento mientras comprobamos tu solicitud de recuperación.",
                "One moment while we validate your password reset request."
              )}
            </p>
          </div>
        )}

        {phase === "ready" && (
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-on-surface">
                  {tr("Nueva contraseña", "Set new password")}
                </h1>
                <p className="text-xs sm:text-sm text-on-surface-variant">
                  {tr(
                    "Elige una contraseña nueva para tu cuenta.",
                    "Choose a new password for your account."
                  )}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
                >
                  {tr("Nueva contraseña", "New password")}
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={tr(
                      "Mínimo 6 caracteres",
                      "At least 6 characters"
                    )}
                    className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 pr-11 text-base text-on-surface outline-none transition focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? tr("Ocultar contraseña", "Hide password")
                        : tr("Mostrar contraseña", "Show password")
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-on-surface-variant hover:text-primary"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1 block text-xs sm:text-sm font-semibold text-on-surface-variant"
                >
                  {tr("Confirmar nueva contraseña", "Confirm new password")}
                </label>
                <input
                  id="reset-confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={tr(
                    "Repite la contraseña",
                    "Repeat your password"
                  )}
                  className="w-full rounded-xl border-2 border-[#005036]/25 bg-white px-3.5 py-2.5 text-base text-on-surface outline-none transition focus:border-primary"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl bg-error-container px-4 py-3 text-xs sm:text-sm font-medium text-on-error-container"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-container disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{tr("Guardando...", "Saving...")}</span>
                  </>
                ) : (
                  <span>
                    {tr("Guardar nueva contraseña", "Save new password")}
                  </span>
                )}
              </button>

              <div className="text-center">
                <Link
                  href="/cuenta"
                  className="text-xs sm:text-sm font-semibold text-primary hover:underline"
                >
                  {tr("Volver a Tu cuenta", "Back to Your account")}
                </Link>
              </div>
            </form>
          </div>
        )}

        {phase === "success" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="h-11 w-11 text-primary" />
            <h1 className="font-display text-xl font-bold text-on-surface">
              {tr("Contraseña actualizada", "Password updated")}
            </h1>
            <p className="text-sm text-on-surface-variant">
              {tr(
                "Tu contraseña se ha cambiado correctamente. Te llevamos a Tu cuenta...",
                "Your password has been updated. Taking you back to Your account..."
              )}
            </p>
            <Link
              href="/cuenta"
              className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-container transition-colors"
            >
              {tr("Ir a Tu cuenta", "Go to Your account")}
            </Link>
          </div>
        )}

        {phase === "invalid" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <AlertCircle className="h-11 w-11 text-error" />
            <h1 className="font-display text-xl font-bold text-on-surface">
              {tr("Enlace no válido o caducado", "Invalid or expired link")}
            </h1>
            {errorMessage && (
              <p className="text-sm text-on-surface-variant">{errorMessage}</p>
            )}
            <Link
              href="/cuenta"
              className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-container transition-colors"
            >
              {tr("Volver a Tu cuenta", "Back to Your account")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
