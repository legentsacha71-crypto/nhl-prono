/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { CSSProperties } from "react";
import Image from "next/image";
import { playerLight, puckFill, type Light } from "@/lib/light";

// Un joueur est un palet vu de face : sa photo dessus, ou son initiale sur la
// couleur de son équipe préférée.
export default function Puck({
  name,
  avatarUrl,
  favorite,
  light,
  size,
  eager = false,
  className = "",
  style,
  innerClassName = "",
  innerStyle,
}: {
  name: string;
  avatarUrl?: string | null;
  // Équipe préférée du joueur, telle qu'enregistrée dans son profil.
  favorite?: string | null;
  // Couleur imposée (deux joueurs comparés qui auraient la même).
  light?: Light;
  size: number;
  // En haut de l'écran : photo chargée tout de suite.
  eager?: boolean;
  className?: string;
  style?: CSSProperties;
  // Ce qui tourne quand le palet roule : la face, pas le reflet du bord.
  innerClassName?: string;
  innerStyle?: CSSProperties;
}) {
  const inner = Math.round(size * 0.92);
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <span
        data-face
        className={`font-poster absolute inset-[4%] grid place-items-center overflow-hidden rounded-full text-white ${innerClassName}`}
        style={{
          // Visible aussi le temps que la photo arrive.
          background: puckFill(light ?? playerLight(favorite)),
          fontSize: Math.round(size * 0.42),
          lineHeight: 1,
          letterSpacing: 0,
          ...innerStyle,
        }}
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt=""
            width={inner}
            height={inner}
            loading={eager ? "eager" : undefined}
            draggable={false}
            // Hors de la grille : une photo en hauteur l'agrandirait, et on
            // n'en verrait que le haut.
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          ([...name][0]?.toUpperCase() ?? "?")
        )}
      </span>
      <img
        src="/3d/jeton.webp"
        alt=""
        width={260}
        height={260}
        draggable={false}
        className="absolute inset-0 h-full w-full"
      />
    </span>
  );
}
