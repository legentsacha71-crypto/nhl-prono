/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { CSSProperties } from "react";
import { digitSrc } from "@/lib/light";

type Kind = "home" | "away" | "gold";

// Un chiffre en relief : blanc tourné vers la gauche (domicile) ou vers la
// droite (extérieur), ou doré pour un score exact et une première place.
export function Digit({
  value,
  kind = "home",
  size,
  className = "",
  style,
}: {
  value: string | number;
  kind?: Kind;
  size: number | string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <img
      src={digitSrc(value, kind)}
      alt=""
      width={400}
      height={400}
      draggable={false}
      className={`block shrink-0 select-none ${className}`}
      style={{ width: size, height: size, ...style }}
    />
  );
}

// Les buts d'une équipe en relief ; au-delà de 9, deux chiffres plus petits
// tiennent dans la même place. `size` : n'importe quelle longueur CSS.
export function GoalDigits({ value, side, size }: { value: number; side: Kind; size: string }) {
  const digits = [...String(value)];
  const wide = digits.length > 1;
  return (
    <span aria-hidden="true" className="flex items-center justify-center" style={{ width: size, height: size }}>
      {digits.map((d, i) => (
        <Digit
          key={i}
          value={d}
          kind={side}
          size={wide ? `calc(${size} * 0.61)` : size}
          style={wide ? { margin: `0 calc(${size} * -0.045)` } : undefined}
        />
      ))}
    </span>
  );
}

// Un nombre entier en chiffres 3D (total, classement). Les images ont de la
// marge autour du chiffre : ils se chevauchent d'autant, avec un petit écart
// entre les milliers.
export function BigNumber({
  value,
  kind = "home",
  size,
  overlap = 0.12,
  className = "",
  digitClassName = "reflect",
  stagger = false,
}: {
  value: number;
  kind?: Kind;
  size: number;
  overlap?: number;
  className?: string;
  digitClassName?: string;
  // Les chiffres tombent l'un après l'autre.
  stagger?: boolean;
}) {
  const digits = [...String(Math.max(0, Math.round(value)))];
  const pull = Math.round(size * overlap);
  return (
    <span aria-hidden="true" className={`flex ${className}`}>
      {digits.map((d, i) => {
        const left = digits.length - 1 - i;
        const thousands = left > 0 && left % 3 === 0;
        return (
          <Digit
            key={i}
            value={d}
            kind={kind}
            size={size}
            className={`${digitClassName} ${stagger ? "drop" : ""}`}
            style={{
              marginLeft: i === 0 ? 0 : -pull,
              marginRight: thousands ? Math.round(size * 0.17) : 0,
              ...(stagger ? { animationDelay: `${i * 50}ms`, animationDuration: "420ms" } : {}),
            }}
          />
        );
      })}
    </span>
  );
}

// Chiffres chargés d'avance (stories) : sans ça, le premier tombe avant que
// son image soit là.
export function DigitPreload() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
      {[..."0123456789"].map((d) => (
        <span key={d}>
          <img src={digitSrc(d, "home")} alt="" width={1} height={1} />
          <img src={digitSrc(d, "away")} alt="" width={1} height={1} />
        </span>
      ))}
      <img src="/3d/palet-on.webp" alt="" width={1} height={1} />
    </span>
  );
}
