/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { ReactNode } from "react";
import Logo from "@/components/Logo";
import { Ice } from "@/components/relief/Arena";
import { NIGHT, shades } from "@/lib/light";

// La lumière de l'appli, quand aucune équipe n'éclaire la glace : un halo
// derrière ce qui est posé dessus, le haut de l'écran reste dans la nuit.
const [HALO, FULL, DEEP] = shades("#0EA5E9");
const GLOW = [
  `radial-gradient(230px 176px at 50% 54%, ${HALO} 0%, ${FULL} 24%, transparent 100%)`,
  `linear-gradient(180deg, ${NIGHT} 0%, ${DEEP} 44%, ${DEEP} 60%, ${NIGHT} 100%)`,
].join(", ");
const FADE = "linear-gradient(#000 62%, transparent)";

// Cadre de la connexion, de l'inscription et du choix du pseudo : une scène
// en haut, qui se tasse sur les petits écrans et quand le clavier s'ouvre, et
// le formulaire en bas, sous le pouce.
export default function AuthFrame({ stage, children }: { stage?: ReactNode; children: ReactNode }) {
  return (
    <main className="overflow-hidden">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        <div className="relative isolate flex flex-1 flex-col items-center pt-[calc(env(safe-area-inset-top)+18px)]">
          <span
            aria-hidden="true"
            className="absolute -bottom-16 left-1/2 top-0 -z-10 w-screen -translate-x-1/2"
            style={{ background: GLOW, WebkitMaskImage: FADE, maskImage: FADE }}
          >
            <span className="mist absolute inset-0" />
          </span>
          <Logo size="md" />
          <div className="relative grid min-h-[176px] w-full flex-1 place-items-center short:min-h-[128px]">
            <Ice style={{ left: "-20px", right: "-20px", top: "calc(50% + 12px)", height: 118 }} />
            {stage ?? (
              <img
                src="/3d/cible.webp"
                alt=""
                width={400}
                height={400}
                className="reflect drop relative h-[136px] w-[136px] short:h-[104px] short:w-[104px]"
              />
            )}
          </div>
        </div>
        <div className="relative">{children}</div>
      </div>
    </main>
  );
}
