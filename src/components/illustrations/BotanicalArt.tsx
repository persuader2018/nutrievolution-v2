"use client";

import React, { useId } from "react";

interface IllustrationProps {
  className?: string;
}

/**
 * Adorno botánico fino en trazo elegante para esquinas de cabeceras y tarjetas editoriales.
 */
export function BotanicalCornerOrnament({ className = "" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 220 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Tallo principal curvo */}
      <path
        d="M214 14C162 28 118 62 76 116C58 139 42 158 24 172"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
      {/* Rama secundaria superior */}
      <path
        d="M158 42C132 24 102 22 76 34"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeOpacity="0.35"
      />
      {/* Hoja 1 (grande superior derecha) */}
      <path
        d="M158 42C168 18 190 10 206 16C198 34 180 46 158 42Z"
        stroke="currentColor"
        strokeWidth="1.35"
        fill="currentColor"
        fillOpacity="0.08"
      />
      {/* Hoja 2 (central izquierda) */}
      <path
        d="M126 68C96 54 68 62 56 80C82 88 108 84 126 68Z"
        stroke="currentColor"
        strokeWidth="1.35"
        fill="currentColor"
        fillOpacity="0.1"
      />
      {/* Hoja 3 (central derecha) */}
      <path
        d="M118 76C144 74 166 90 172 110C148 112 128 98 118 76Z"
        stroke="currentColor"
        strokeWidth="1.35"
        fill="currentColor"
        fillOpacity="0.07"
      />
      {/* Hoja 4 (inferior izquierda) */}
      <path
        d="M84 108C58 102 36 114 28 132C52 136 72 126 84 108Z"
        stroke="currentColor"
        strokeWidth="1.3"
        fill="currentColor"
        fillOpacity="0.09"
      />
      {/* Hoja 5 (inferior derecha) */}
      <path
        d="M72 122C94 126 110 142 112 162C90 158 76 144 72 122Z"
        stroke="currentColor"
        strokeWidth="1.3"
        fill="currentColor"
        fillOpacity="0.06"
      />
      {/* Pequeños frutos / nodos de precisión botánica */}
      <circle cx="96" cy="30" r="3" fill="currentColor" fillOpacity="0.4" />
      <circle cx="144" cy="60" r="2.5" fill="currentColor" fillOpacity="0.35" />
      <circle cx="52" cy="152" r="2.8" fill="currentColor" fillOpacity="0.35" />
    </svg>
  );
}

interface AnimatedWaterBottleProps {
  percent: number;
  className?: string;
}

/**
 * Botella / jarra estilizada SVG cuyo nivel de agua sube suavemente según `percent` (0..100)
 * con ondas animadas y burbujas sutiles.
 */
export function AnimatedWaterBottle({
  percent,
  className = "",
}: AnimatedWaterBottleProps) {
  const uid = useId().replace(/:/g, "");
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));

  // Cuerpo útil de la botella: y = 44 (100%) hasta y = 180 (0%)
  const topY = 44;
  const bottomY = 180;
  const waterY = bottomY - (clamped / 100) * (bottomY - topY);

  return (
    <svg
      viewBox="0 0 120 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Nivel de hidratación al ${Math.round(clamped)} por ciento`}
      className={className}
    >
      <defs>
        <clipPath id={`bottle-clip-${uid}`}>
          <path d="M44 26H76V40C76 46 88 52 88 66V166C88 176 80 184 70 184H50C40 184 32 176 32 166V66C32 52 44 46 44 40V26Z" />
        </clipPath>
        <linearGradient
          id={`water-grad-${uid}`}
          x1="60"
          y1="44"
          x2="60"
          y2="184"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1CA383" stopOpacity="0.82" />
          <stop offset="55%" stopColor="#0F766E" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#005036" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient
          id={`glass-shine-${uid}`}
          x1="34"
          y1="56"
          x2="52"
          y2="160"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* Sombra suave en la base */}
      <ellipse cx="60" cy="190" rx="28" ry="4.5" fill="#005036" fillOpacity="0.12" />

      {/* Fondo de cristal translúcido */}
      <path
        d="M44 26H76V40C76 46 88 52 88 66V166C88 176 80 184 70 184H50C40 184 32 176 32 166V66C32 52 44 46 44 40V26Z"
        fill="#E6F4EC"
        fillOpacity="0.55"
      />

      {/* Agua animada dentro del clip de la botella */}
      <g clipPath={`url(#bottle-clip-${uid})`}>
        <g
          style={{
            transform: `translateY(${waterY}px)`,
            transition: "transform 650ms cubic-bezier(0.2, 0, 0, 1)",
          }}
        >
          {/* Onda trasera suave */}
          <path
            d="M-60 4 Q-45 -3 -30 4 T0 4 T30 4 T60 4 T90 4 T120 4 T150 4 T180 4 V160 H-60 Z"
            fill="#66C7A9"
            fillOpacity="0.45"
          >
            <animateTransform
              attributeName="transform"
              type="translate"
              from="0 0"
              to="60 0"
              dur="4.8s"
              repeatCount="indefinite"
            />
          </path>

          {/* Onda principal */}
          <path
            d="M-60 6 Q-45 12 -30 6 T0 6 T30 6 T60 6 T90 6 T120 6 T150 6 T180 6 V160 H-60 Z"
            fill={`url(#water-grad-${uid})`}
          >
            <animateTransform
              attributeName="transform"
              type="translate"
              from="60 0"
              to="0 0"
              dur="3.6s"
              repeatCount="indefinite"
            />
          </path>

          {/* Burbujas sutiles cuando hay agua */}
          {clamped > 8 && (
            <>
              <circle cx="48" cy="26" r="2.2" fill="#E6F4EC" fillOpacity="0.55">
                <animate
                  attributeName="cy"
                  values="38;10;38"
                  dur="3.2s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle cx="70" cy="42" r="1.6" fill="#E6F4EC" fillOpacity="0.48">
                <animate
                  attributeName="cy"
                  values="54;16;54"
                  dur="4.1s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle cx="58" cy="60" r="2.6" fill="#E6F4EC" fillOpacity="0.35">
                <animate
                  attributeName="cy"
                  values="74;22;74"
                  dur="5s"
                  repeatCount="indefinite"
                />
              </circle>
            </>
          )}
        </g>
      </g>

      {/* Reflejo de cristal izquierdo */}
      <path
        d="M40 66C40 58 46 54 48 48V166C44 164 40 158 40 150V66Z"
        fill={`url(#glass-shine-${uid})`}
      />

      {/* Marcas de medición minimalistas */}
      <g stroke="#005036" strokeOpacity="0.32" strokeWidth="1.25" strokeLinecap="round">
        <line x1="74" y1="78" x2="82" y2="78" />
        <line x1="76" y1="104" x2="82" y2="104" />
        <line x1="74" y1="130" x2="82" y2="130" />
        <line x1="76" y1="156" x2="82" y2="156" />
      </g>

      {/* Contorno de la botella */}
      <path
        d="M44 26H76V40C76 46 88 52 88 66V166C88 176 80 184 70 184H50C40 184 32 176 32 166V66C32 52 44 46 44 40V26Z"
        stroke="#005036"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Tapón botánico */}
      <rect
        x="41"
        y="12"
        width="38"
        height="14"
        rx="5"
        fill="#005036"
      />
      <line
        x1="48"
        y1="19"
        x2="72"
        y2="19"
        stroke="#E6F4EC"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface FlameStreakIllustrationProps {
  days: number;
  className?: string;
}

/**
 * Insignia ilustrada con llama cálida ámbar/esmeralda animada y número de racha.
 */
export function FlameStreakIllustration({
  days,
  className = "",
}: FlameStreakIllustrationProps) {
  const uid = useId().replace(/:/g, "");
  const safeDays = Math.max(0, Math.floor(Number.isFinite(days) ? days : 0));

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Racha de ${safeDays} días consecutivos`}
      className={className}
    >
      <defs>
        <linearGradient
          id={`flame-outer-${uid}`}
          x1="60"
          y1="14"
          x2="60"
          y2="92"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#914847" />
        </linearGradient>
        <linearGradient
          id={`flame-inner-${uid}`}
          x1="60"
          y1="38"
          x2="60"
          y2="86"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Anillo botánico exterior */}
      <circle
        cx="60"
        cy="60"
        r="52"
        fill="#FEF3C7"
        fillOpacity="0.45"
        stroke="#005036"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <path
        d="M16 60 A44 44 0 0 1 60 16"
        stroke="#005036"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M104 60 A44 44 0 0 1 60 104"
        stroke="#B45309"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Hojitas botánicas en la base */}
      <path
        d="M38 86C26 84 20 75 22 65C32 67 39 75 38 86Z"
        fill="#186A4B"
        fillOpacity="0.85"
      />
      <path
        d="M82 86C94 84 100 75 98 65C88 67 81 75 82 86Z"
        fill="#005036"
        fillOpacity="0.85"
      />

      {/* Llama exterior con pulso suave */}
      <g>
        <path
          d="M60 18C66 32 82 42 82 62C82 77 72 88 60 88C48 88 38 77 38 62C38 51 44 43 48 36C49 42 52 45 55 46C53 36 55 25 60 18Z"
          fill={`url(#flame-outer-${uid})`}
        >
          <animateTransform
            attributeName="transform"
            type="scale"
            values="1 1;1.02 0.98;1 1"
            dur="2.8s"
            repeatCount="indefinite"
            additive="sum"
          />
        </path>

        {/* Llama interior cálida */}
        <path
          d="M60 42C64 51 72 56 72 67C72 76 67 82 60 82C53 82 48 76 48 67C48 59 53 52 60 42Z"
          fill={`url(#flame-inner-${uid})`}
        />
      </g>

      {/* Cápsula inferior con el número de racha */}
      <rect
        x="34"
        y="76"
        width="52"
        height="26"
        rx="13"
        fill="#005036"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      <text
        x="60"
        y="93.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="14"
        fontWeight="700"
        fontFamily="var(--font-mono), monospace"
      >
        {safeDays}d
      </text>
    </svg>
  );
}

/**
 * Ilustración editorial minimalista botánica de equilibrio y progreso corporal.
 */
export function BodyEvolutionIllustration({ className = "" }: IllustrationProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Ilustración botánica de equilibrio y evolución corporal"
      className={className}
    >
      <defs>
        <linearGradient
          id={`evo-area-${uid}`}
          x1="120"
          y1="30"
          x2="120"
          y2="140"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#186A4B" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#186A4B" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Fondo orgánico suave */}
      <circle cx="122" cy="82" r="64" fill="#E6F4EC" fillOpacity="0.6" />
      <circle
        cx="122"
        cy="82"
        r="52"
        stroke="#005036"
        strokeOpacity="0.14"
        strokeDasharray="4 5"
        strokeWidth="1.25"
      />

      {/* Área suave bajo la curva de progreso */}
      <path
        d="M28 124C56 122 72 104 98 94C124 84 146 90 168 68C184 52 198 42 212 36V138H28V124Z"
        fill={`url(#evo-area-${uid})`}
      />

      {/* Curva ascendente de evolución */}
      <path
        d="M28 124C56 122 72 104 98 94C124 84 146 90 168 68C184 52 198 42 212 36"
        stroke="#005036"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Nodos de progreso */}
      <circle cx="98" cy="94" r="4.5" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.4" />
      <circle cx="168" cy="68" r="4.5" fill="#FFFFFF" stroke="#B45309" strokeWidth="2.4" />
      <circle cx="212" cy="36" r="6" fill="#005036" stroke="#E6F4EC" strokeWidth="3" />

      {/* Brote botánico en el punto de equilibrio */}
      <path
        d="M122 132V62"
        stroke="#186A4B"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <path
        d="M122 88C104 86 94 74 96 60C110 62 120 72 122 88Z"
        fill="#C8E7D4"
        stroke="#005036"
        strokeWidth="1.4"
      />
      <path
        d="M122 76C138 72 148 58 144 44C130 48 122 60 122 76Z"
        fill="#186A4B"
        fillOpacity="0.88"
      />

      {/* Línea base editorial */}
      <line
        x1="20"
        y1="138"
        x2="220"
        y2="138"
        stroke="#005036"
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
