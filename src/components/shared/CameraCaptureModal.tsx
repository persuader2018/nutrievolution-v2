"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Image as ImageIcon,
  Loader2,
  SwitchCamera,
  X,
} from "lucide-react";
import { compressImageFile } from "@/components/ia/imageUtils";

export interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
  defaultFacingMode?: "environment" | "user";
  maxDimension?: number;
  title?: string;
}

export default function CameraCaptureModal(props: CameraCaptureModalProps) {
  if (!props.open) return null;
  return (
    <CameraCaptureModalInner
      key={props.defaultFacingMode || "environment"}
      onClose={props.onClose}
      onCapture={props.onCapture}
      defaultFacingMode={props.defaultFacingMode || "environment"}
      maxDimension={props.maxDimension || 900}
      title={props.title || "Hacer foto"}
    />
  );
}

function CameraCaptureModalInner({
  onClose,
  onCapture,
  defaultFacingMode,
  maxDimension,
  title,
}: {
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
  defaultFacingMode: "environment" | "user";
  maxDimension: number;
  title: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    defaultFacingMode
  );
  const [status, setStatus] = useState<"starting" | "ready" | "error">(
    "starting"
  );
  const [errorText, setErrorText] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignorar
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      stopStream();

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        if (!active) return;
        setStatus("error");
        setErrorText(
          "Tu navegador no permite abrir la cámara directamente. Puedes elegir una foto desde tu dispositivo."
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          // Fallback genérico si el dispositivo no soporta el facingMode concreto
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          try {
            await video.play();
          } catch {
            // autoPlay + playsInline se encarga en algunos WebViews
          }
        }
        setErrorText(null);
        setStatus("ready");
      } catch (err) {
        if (!active) return;
        const name = err instanceof Error ? err.name : "";
        let friendly =
          "No se pudo acceder a la cámara. Comprueba los permisos de cámara de la app o elige una imagen del dispositivo.";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          friendly =
            "Permiso de cámara denegado. Actívalo en los ajustes del móvil o elige una foto desde tu dispositivo.";
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          friendly =
            "No se ha detectado ninguna cámara disponible en este dispositivo.";
        }
        setStatus("error");
        setErrorText(friendly);
      }
    }

    void startCamera();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        stopStream();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
      stopStream();
    };
  }, [facingMode, onClose, stopStream]);

  function handleClose() {
    stopStream();
    onClose();
  }

  function handleFlipCamera() {
    setStatus("starting");
    setErrorText(null);
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }

  function handleCaptureFrame() {
    const video = videoRef.current;
    if (!video || capturing) return;

    const rawW = video.videoWidth || 1280;
    const rawH = video.videoHeight || 960;
    let width = rawW;
    let height = rawH;

    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    setCapturing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("No se pudo crear el lienzo para capturar la foto.");
      }

      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      stopStream();
      onCapture(dataUrl);
      onClose();
    } catch {
      setErrorText("No se pudo capturar la foto. Inténtalo de nuevo.");
      setCapturing(false);
    }
  }

  async function handleFallbackFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, maxDimension, 0.88);
      stopStream();
      onCapture(compressed.dataUrl);
      onClose();
    } catch {
      setErrorText("No se pudo leer el archivo seleccionado.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] bg-black text-white flex flex-col"
    >
      {/* Barra superior */}
      <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3.5 bg-gradient-to-b from-black/85 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-5 h-5 text-[#6EE7B7] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base sm:text-lg font-semibold truncate">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status !== "error" && (
            <button
              type="button"
              onClick={handleFlipCamera}
              aria-label="Cambiar de cámara"
              className="min-h-[42px] px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <SwitchCamera className="w-4 h-4" aria-hidden="true" />
              <span>{facingMode === "environment" ? "Frontal" : "Trasera"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar cámara"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Visor de cámara */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black">
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          className={`w-full h-full object-cover ${
            facingMode === "user" ? "scale-x-[-1]" : ""
          } ${status === "ready" ? "opacity-100" : "opacity-0"}`}
        />

        {status === "starting" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Loader2
              className="w-9 h-9 animate-spin text-[#6EE7B7]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-white/90">
              Abriendo cámara...
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
              <AlertCircle
                className="w-7 h-7 text-[#FDE68A]"
                aria-hidden="true"
              />
            </div>
            <p className="text-sm sm:text-base text-white/95 leading-relaxed">
              {errorText}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => fallbackInputRef.current?.click()}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#005036] hover:bg-[#186A4B] text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" aria-hidden="true" />
                <span>Elegir archivo</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Input de respaldo si no hay cámara */}
      <input
        ref={fallbackInputRef}
        type="file"
        accept="image/*"
        onChange={handleFallbackFile}
        className="hidden"
        aria-label="Elegir imagen desde el dispositivo"
      />

      {/* Barra inferior con botón disparador */}
      {status !== "error" && (
        <div className="relative z-10 px-6 py-6 pb-8 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-center gap-8">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-sm font-semibold text-white transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={status !== "ready" || capturing}
            onClick={handleCaptureFrame}
            aria-label="Capturar foto"
            className="w-20 h-20 rounded-full border-4 border-white bg-white/20 p-1.5 flex items-center justify-center active:scale-95 transition disabled:opacity-40 cursor-pointer"
          >
            <span className="w-full h-full rounded-full bg-white block shadow-md" />
          </button>

          <button
            type="button"
            onClick={handleFlipCamera}
            aria-label="Voltear cámara"
            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
