/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { ReactNode } from "react";
import { Ice } from "@/components/relief/Arena";

// Le podium fait de palets empilés, sous trois projecteurs. Dessiné pour
// 375 px de large et centré : `children` se place dedans, en pixels.

// Pied de chaque marche : 1er au milieu, 2e à gauche, 3e à droite.
export const STEPS = [
  { x: 188, foot: 81 },
  { x: 72, foot: 114 },
  { x: 302, foot: 146 },
] as const;

function Beam({ x, width, height, color }: { x: number; width: number; height: number; color: string }) {
  return (
    <span
      className="absolute -top-4"
      style={{ left: x - width / 2, width, height, filter: "blur(7px)" }}
    >
      <span
        className="block h-full w-full"
        style={{
          clipPath: "polygon(43% 0, 57% 0, 100% 100%, 0 100%)",
          background: `linear-gradient(180deg, rgba(${color},0.62), rgba(${color},0.2) 55%, rgba(${color},0.03) 96%)`,
        }}
      />
    </span>
  );
}

const WHITE = "196,214,255";
const GOLD = "255,200,90";

export default function PodiumStage({
  height,
  top,
  rise = 8,
  children,
}: {
  // Hauteur de la scène, et place du podium depuis le haut.
  height: number;
  top: number;
  // De combien les projecteurs dépassent au-dessus de la scène (derrière le
  // titre de la page).
  rise?: number;
  children: ReactNode;
}) {
  const floor = top + rise;
  return (
    <div className="relative isolate overflow-x-clip" style={{ height }}>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 overflow-hidden"
        // La glace s'efface avant le bas de la scène, sans trait net.
        style={{ top: -rise, maskImage: "linear-gradient(#000 calc(100% - 60px), transparent)" }}
      >
        <span className="absolute left-[calc(50%-187.5px)] top-0 w-[375px]">
          <Beam x={72} width={150} height={floor + 150} color={WHITE} />
          <Beam x={303} width={150} height={floor + 150} color={WHITE} />
          <Beam x={188} width={190} height={floor + 135} color={GOLD} />
        </span>
        <span className="mist absolute inset-0" />
        {rise > 40 && (
          <span
            className="absolute inset-x-0 top-0"
            style={{ height: rise * 2, background: "linear-gradient(180deg, rgba(7,8,10,0.62) 45%, transparent)" }}
          />
        )}
        <Ice style={{ left: -40, right: -40, top: floor + 80, height: 120, opacity: 0.55 }} />
      </span>
      <div className="absolute left-[calc(50%-187.5px)] top-0 h-full w-[375px]">
        <img
          src="/3d/podium.webp"
          alt=""
          width={348}
          height={136}
          draggable={false}
          className="absolute left-[13px] h-[136px] w-[348px] select-none"
          style={{
            top,
            WebkitBoxReflect: "below -9px linear-gradient(transparent 70%, rgba(0,0,0,0.34))",
          }}
        />
        {children}
      </div>
    </div>
  );
}
