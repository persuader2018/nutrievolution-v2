"use client";

import React from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface PhotoZoomModalProps {
  imageUrl: string | null;
  title?: string;
  onClose: () => void;
}

export default function PhotoZoomModal({
  imageUrl,
  title,
  onClose,
}: PhotoZoomModalProps) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => (locale === "en" ? en : es);

  if (!imageUrl || !imageUrl.trim()) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181D1A]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title || tr("Vista ampliada de fotografía", "Expanded photo view")}
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-[24px] border border-white/15 bg-[var(--inverse-surface)] shadow-botanical-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 text-[var(--inverse-on-surface)]">
          <p className="truncate font-display text-[15px] font-semibold">
            {title || tr("Fotografía", "Photo")}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Cerrar vista ampliada", "Close expanded view")}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex max-h-[80vh] items-center justify-center p-2">
          <img
            src={imageUrl}
            alt={title || tr("Vista ampliada", "Expanded view")}
            className="max-h-[76vh] w-auto rounded-xl object-contain"
          />
        </div>
      </div>
    </div>
  );
}
