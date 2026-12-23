/* eslint-disable @next/next/no-img-element -- images d'environ 18 Ko, déjà à la
   bonne taille et gardées un an par le téléphone : l'optimiseur de Next
   n'apporterait que des requêtes en plus. */
import type { CSSProperties } from "react";
import { crestSrc } from "@/lib/light";

// Le blason d'une équipe, en relief (voir CREST dans light.ts). Celui du
// domicile et celui de l'extérieur sont tournés l'un vers l'autre. Équipe
// sans image (sélection, club inconnu) : son sigle en texte.
export default function Crest({
  abbrev,
  side,
  size,
  lazy = false,
  className = "",
  style,
}: {
  abbrev: string;
  side: "home" | "away";
  // En pixels, ou n'importe quelle longueur CSS.
  size: number | string;
  // Longues listes : image chargée seulement à l'approche de l'écran.
  lazy?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const src = crestSrc(abbrev, side);
  const box = { width: size, height: size, ...style };
  if (!src) {
    return (
      <span aria-hidden="true" className={`grid shrink-0 place-items-center ${className}`} style={box}>
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <text
            x="50"
            y="60"
            textAnchor="middle"
            className="font-poster"
            fontSize={abbrev.length > 3 ? 22 : 30}
            fill="#F6F7F9"
          >
            {abbrev}
          </text>
        </svg>
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      width={400}
      height={400}
      draggable={false}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      className={`block shrink-0 select-none ${className}`}
      style={box}
    />
  );
}
