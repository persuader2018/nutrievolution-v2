"use client";

import React from "react";
import Link from "next/link";
import { LEGAL_CONFIG } from "@/config/legal";
import { openCookieSettingsModal } from "@/components/CookieBanner";

interface LegalFooterProps {
  compact?: boolean;
  className?: string;
}

const LEGAL_LINKS = [
  { href: "/legal/aviso-legal", label: "Aviso Legal" },
  { href: "/legal/privacidad", label: "Privacidad" },
  { href: "/legal/cookies", label: "Cookies" },
  { href: "/legal/terminos", label: "Términos" },
  { href: "/legal/baja-cuenta", label: "Baja de cuenta" },
] as const;

export function LegalFooter({
  compact = false,
  className = "",
}: LegalFooterProps) {
  return (
    <footer
      className={`border-t border-outline-variant/70 bg-surface-lowest/70 text-on-surface-variant ${
        compact ? "px-4 py-4" : "px-5 py-7"
      } ${className}`}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt={LEGAL_CONFIG.brandName}
            width={24}
            height={24}
            className="h-6 w-6 shrink-0"
          />
          <div className="text-xs leading-snug">
            <span className="font-display font-semibold text-on-surface">
              {LEGAL_CONFIG.brandName}
            </span>
            <span className="mx-1.5 text-outline">·</span>
            <span>
              © {new Date().getFullYear()} {LEGAL_CONFIG.ownerName}
            </span>
          </div>
        </div>

        <nav
          aria-label="Enlaces legales"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
        >
          {LEGAL_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="font-medium text-on-surface-variant transition hover:text-primary hover:underline underline-offset-4"
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={openCookieSettingsModal}
            className="font-medium text-primary transition hover:underline underline-offset-4"
          >
            Configurar cookies
          </button>
        </nav>
      </div>

      {!compact && (
        <p className="mx-auto mt-3 max-w-5xl text-[11px] leading-relaxed text-outline">
          Información nutricional orientativa. No sustituye el diagnóstico ni el
          seguimiento de un profesional sanitario o dietista-nutricionista
          colegiado. Contacto:{" "}
          <a
            href={`mailto:${LEGAL_CONFIG.email}`}
            className="text-on-surface-variant underline decoration-outline/50 underline-offset-2 hover:text-primary"
          >
            {LEGAL_CONFIG.email}
          </a>
          .
        </p>
      )}
    </footer>
  );
}

export default LegalFooter;
