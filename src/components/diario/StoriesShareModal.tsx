"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, Download, Share2, Sparkles, Loader2 } from "lucide-react";
import type { MacroTotals, MetabolicGoals } from "@/types/nutrition";
import { useI18n } from "@/lib/i18n";

interface StoriesShareModalProps {
  open: boolean;
  onClose: () => void;
  dateLabel: string;
  totals: MacroTotals;
  goals: MetabolicGoals;
  weightKg?: number;
  bodyFatPercent?: number;
  bodyPhotoUrl?: string;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.trim().split(/\s+/);
  let line = "";
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export default function StoriesShareModal({
  open,
  onClose,
  dateLabel,
  totals,
  goals,
  weightKg,
  bodyFatPercent,
  bodyPhotoUrl,
}: StoriesShareModalProps) {
  const { locale } = useI18n();
  const tr = useCallback(
    (es: string, en: string) => (locale === "en" ? en : es),
    [locale]
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phrase, setPhrase] = useState<string>(
    locale === "en"
      ? "Daily consistency, real results."
      : "Constancia diaria, resultados reales."
  );
  const [loadingPhrase, setLoadingPhrase] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const renderCanvas = useCallback(
    async (activePhrase: string) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fondo esmeralda claro Nutrievolution
      const grad = ctx.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, "#F7FAF5");
      grad.addColorStop(1, "#E6F4EC");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Cabecera marca
      ctx.fillStyle = "#005036";
      ctx.beginPath();
      ctx.roundRect(72, 86, 84, 84, 22);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 44px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("N", 114, 143);

      ctx.textAlign = "left";
      ctx.fillStyle = "#181D1A";
      ctx.font = "700 46px sans-serif";
      ctx.fillText("Nutrievolution", 178, 126);
      ctx.fillStyle = "#3F4943";
      ctx.font = "500 28px sans-serif";
      ctx.fillText(dateLabel, 178, 166);

      // Foto corporal (si existe) o bloque limpio de resumen
      let nextY = 230;
      if (bodyPhotoUrl) {
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.crossOrigin = "anonymous";
            image.onload = () => resolve(image);
            image.onerror = reject;
            image.src = bodyPhotoUrl;
          });
          const boxX = 72;
          const boxY = 230;
          const boxW = 936;
          const boxH = 740;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, 36);
          ctx.clip();
          const scale = Math.max(boxW / img.width, boxH / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          ctx.drawImage(
            img,
            boxX + (boxW - drawW) / 2,
            boxY + (boxH - drawH) / 2,
            drawW,
            drawH
          );
          ctx.restore();
          nextY = boxY + boxH + 44;
        } catch {
          nextY = 260;
        }
      } else {
        nextY = 280;
      }

      // Frase motivadora con word-wrap arreglado
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(72, nextY, 936, 178, 32);
      ctx.fill();
      ctx.strokeStyle = "#D5DDD7";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#005036";
      ctx.font = "700 38px sans-serif";
      ctx.textAlign = "left";
      drawWrappedText(ctx, `“${activePhrase}”`, 116, nextY + 72, 848, 50, 2);

      // Tarjeta de calorías y macros
      const cardY = nextY + 216;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(72, cardY, 936, 460, 36);
      ctx.fill();
      ctx.strokeStyle = "#D5DDD7";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#3F4943";
      ctx.font = "600 30px sans-serif";
      ctx.fillText("RESUMEN DEL DÍA", 120, cardY + 72);

      ctx.fillStyle = "#005036";
      ctx.font = "700 84px sans-serif";
      ctx.fillText(`${totals.calories} kcal`, 120, cardY + 168);

      ctx.fillStyle = "#6F7A72";
      ctx.font = "500 32px sans-serif";
      ctx.fillText(`de ${goals.calories} kcal objetivo`, 120, cardY + 218);

      const macroRows = [
        {
          label: "Proteínas",
          val: `${totals.protein}g / ${goals.proteinGrams}g`,
          pct: Math.min(1, totals.protein / Math.max(1, goals.proteinGrams)),
          color: "#0F766E",
        },
        {
          label: "Carbohidratos",
          val: `${totals.carbs}g / ${goals.carbsGrams}g`,
          pct: Math.min(1, totals.carbs / Math.max(1, goals.carbsGrams)),
          color: "#B45309",
        },
        {
          label: "Grasas",
          val: `${totals.fat}g / ${goals.fatGrams}g`,
          pct: Math.min(1, totals.fat / Math.max(1, goals.fatGrams)),
          color: "#914847",
        },
      ];

      macroRows.forEach((row, idx) => {
        const y = cardY + 278 + idx * 58;
        ctx.fillStyle = "#181D1A";
        ctx.font = "600 28px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(row.label, 120, y);

        ctx.textAlign = "right";
        ctx.fillStyle = "#3F4943";
        ctx.fillText(row.val, 960, y);

        ctx.textAlign = "left";
        ctx.fillStyle = "#EBEFEA";
        ctx.beginPath();
        ctx.roundRect(120, y + 14, 840, 14, 7);
        ctx.fill();

        ctx.fillStyle = row.color;
        ctx.beginPath();
        ctx.roundRect(120, y + 14, Math.max(14, 840 * row.pct), 14, 7);
        ctx.fill();
      });

      // Peso y % grasa si existen
      if (weightKg || bodyFatPercent) {
        const metaY = cardY + 498;
        ctx.fillStyle = "#005036";
        ctx.beginPath();
        ctx.roundRect(72, metaY, 936, 118, 28);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 36px sans-serif";
        const parts: string[] = [];
        if (weightKg) parts.push(`Peso: ${weightKg} kg`);
        if (bodyFatPercent) parts.push(`Grasa corporal: ${bodyFatPercent}%`);
        ctx.textAlign = "center";
        ctx.fillText(parts.join("   ·   "), 540, metaY + 72);
      }

      // Pie limpio
      ctx.textAlign = "center";
      ctx.fillStyle = "#3F4943";
      ctx.font = "600 28px sans-serif";
      ctx.fillText("nutrievolution-ten.vercel.app", 540, 1848);

      setPreviewUrl(canvas.toDataURL("image/png"));
    },
    [bodyFatPercent, bodyPhotoUrl, dateLabel, goals, totals, weightKg]
  );

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchPhraseAndDraw() {
      await Promise.resolve();
      if (!active) return;
      setShareMsg(null);
      setLoadingPhrase(true);
      let nextPhrase = tr(
        "Constancia diaria, resultados reales.",
        "Daily consistency, real results."
      );
      try {
        const res = await fetch("/api/ai/story-phrase", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            calories: Math.max(0, Number(totals.calories) || 0),
            targetCalories: Math.max(1, Number(goals.calories) || 2100),
            protein: Math.max(0, Number(totals.protein) || 0),
            targetProtein: Math.max(1, Number(goals.proteinGrams) || 150),
            carbs: Math.max(0, Number(totals.carbs) || 0),
            fat: Math.max(0, Number(totals.fat) || 0),
            ...(weightKg && weightKg > 0 ? { weightKg } : {}),
            ...(bodyFatPercent && bodyFatPercent > 0 ? { bodyFatPercent } : {}),
            locale,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { phrase?: string };
          if (data.phrase) nextPhrase = data.phrase;
        }
      } catch {
        // fallback limpio
      } finally {
        if (active) {
          setPhrase(nextPhrase);
          setLoadingPhrase(false);
          void renderCanvas(nextPhrase);
        }
      }
    }

    void fetchPhraseAndDraw();
    return () => {
      active = false;
    };
  }, [
    open,
    bodyFatPercent,
    goals.calories,
    goals.proteinGrams,
    locale,
    renderCanvas,
    totals.calories,
    totals.carbs,
    totals.fat,
    totals.protein,
    tr,
    weightKg,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `nutrievolution-story-${Date.now()}.png`;
    link.click();
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current?.toBlob(resolve, "image/png")
      );
      if (!blob) return;
      const file = new File([blob], "nutrievolution-story.png", {
        type: "image/png",
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "Mi progreso en Nutrievolution",
          text: phrase,
          files: [file],
        });
        setShareMsg("Compartido correctamente.");
      } else {
        handleDownload();
        setShareMsg("Imagen descargada para compartir en Stories.");
      }
    } catch {
      setShareMsg("Puedes descargar la imagen directamente.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181D1A]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stories-modal-title"
    >
      <div className="animate-fade-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 shadow-botanical-elevated">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--primary)]" />
            <h2
              id="stories-modal-title"
              className="font-display text-[19px] font-bold text-[var(--on-surface)]"
            >
              {tr("Compartir Stories 9:16", "Share Stories 9:16")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Cerrar compartir", "Close share modal")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-4 flex justify-center">
          {previewUrl && previewUrl.trim() ? (
            <img
              src={previewUrl}
              alt={tr(
                "Vista previa de composición Stories 9:16",
                "Stories 9:16 preview"
              )}
              className="max-h-[430px] w-auto rounded-2xl border border-[var(--outline-variant)] shadow-botanical"
            />
          ) : (
            <div className="flex h-[320px] w-[180px] flex-col items-center justify-center gap-2 rounded-2xl bg-[var(--surface-container-low)] text-[13px] text-[var(--on-surface-variant)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
              <span>{tr("Generando...", "Generating...")}</span>
            </div>
          )}
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-[12px] font-semibold text-[var(--on-surface-variant)]">
            {tr("Frase motivadora", "Motivational caption")}{" "}
            {loadingPhrase
              ? tr("(generando con IA...)", "(generating with AI...)")
              : ""}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              className="min-h-[42px] flex-1 rounded-xl border border-[var(--outline-variant)] px-3 text-[13px] focus:border-[var(--primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void renderCanvas(phrase)}
              className="min-h-[42px] rounded-xl border border-[var(--outline-variant)] px-3 text-[12px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]"
            >
              {tr("Aplicar", "Apply")}
            </button>
          </div>
        </div>

        {shareMsg && (
          <p className="mt-2 text-center text-[12px] font-medium text-[var(--primary)]">
            {shareMsg}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-4 text-[13px] font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-container)]"
          >
            <Download className="h-4 w-4" />
            {tr("Descargar PNG", "Download PNG")}
          </button>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-container)]"
          >
            <Share2 className="h-4 w-4" />
            {tr("Compartir", "Share")}
          </button>
        </div>
      </div>
    </div>
  );
}
