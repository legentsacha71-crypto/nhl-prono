import type { CSSProperties } from "react";
import { lit, unlit, type Light } from "@/lib/light";

const LEFT = "polygon(0 0, 55% 0, 45% 100%, 0 100%)";
const RIGHT = "polygon(55.7% 0, 100% 0, 100% 100%, 45.7% 100%)";

// Le décor d'un match : la patinoire coupée en biais, chaque moitié éclairée
// par une équipe. `home` / `away` : intensité de sa lumière, de 0 (l'équipe
// perd) à 1.
export function Split({ lights, home, away }: { lights: readonly [Light, Light]; home: number; away: number }) {
  return (
    <>
      <span aria-hidden="true" className="absolute inset-0" style={{ clipPath: LEFT, background: unlit(lights[0]) }}>
        <span className="glow absolute inset-0" style={{ background: lit(lights[0], 25), opacity: home }} />
        <span
          className="glow mist absolute bottom-[6%] -left-[8%] right-1/2 top-0"
          style={{ opacity: home ? 0.95 : 0.12 }}
        />
      </span>
      <span aria-hidden="true" className="absolute inset-0" style={{ clipPath: RIGHT, background: unlit(lights[1]) }}>
        <span className="glow absolute inset-0" style={{ background: lit(lights[1], 75), opacity: away }} />
        <span
          className="glow mist absolute bottom-[6%] left-1/2 -right-[8%] top-0 -scale-x-100"
          style={{ opacity: away ? 0.95 : 0.12 }}
        />
      </span>
    </>
  );
}

// Assombrit le haut d'une affiche, pour que l'heure s'y lise.
export function TopShade({ height }: { height: number | string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-x-0 top-0"
      style={{
        height,
        background: "linear-gradient(180deg, rgba(0,0,0,0.56), rgba(0,0,0,0.4) 45%, transparent)",
      }}
    />
  );
}

// Glace au sol.
export function Ice({ style }: { style: CSSProperties }) {
  return <span aria-hidden="true" className="ice absolute" style={style} />;
}

// Filet de lumière sur le bord d'une carte.
export function Rim({ radius, strong = false }: { radius: number; strong?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        borderRadius: radius,
        boxShadow: strong
          ? "inset 0 1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(255,255,255,0.08)"
          : "inset 0 1px 0 rgba(255,255,255,0.24), inset 0 0 0 1px rgba(255,255,255,0.05)",
      }}
    />
  );
}
