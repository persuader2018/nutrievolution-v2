"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/AppShell";
import BeforeAfterComparator from "@/components/evolucion/BeforeAfterComparator";
import { useI18n } from "@/lib/i18n";

export default function EvolucionComparadorPage() {
  const { locale } = useI18n();
  return (
    <AppShell activeTab="evolucion">
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/evolucion"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-surface-lowest border border-outline-variant px-4 py-1.5 text-sm font-semibold text-on-surface hover:bg-surface-low transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>
              {locale === "en" ? "Back to Progress" : "Volver a Evolución"}
            </span>
          </Link>
        </div>

        <BeforeAfterComparator />
      </div>
    </AppShell>
  );
}
