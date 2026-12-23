import type { Light } from "@/lib/light";
import type { FormGame, FormResult } from "@/lib/teamFormTypes";

// Derniers résultats d'une équipe après 60 minutes, du plus ancien au plus
// récent : une victoire est éclairée à ses couleurs, une défaite reste dans
// l'ombre. null : pas encore chargés.

const LETTER: Record<FormResult, string> = { W: "V", D: "N", L: "D" };
const WORD: Record<FormResult, string> = { W: "victoire", D: "nul", L: "défaite" };
const INK: Record<FormResult, string> = { W: "text-white", D: "text-ink", L: "text-mute" };

export function formLabel(games: FormGame[] | null): string {
  if (!games) return "chargement";
  return games.map((g) => WORD[g.result]).join(", ") || "aucun";
}

export default function FormDots({ games, light }: { games: FormGame[] | null; light: Light }) {
  const background = (result: FormResult) =>
    result === "W"
      ? `linear-gradient(180deg, ${light[1]}, ${light[2]})`
      : result === "D"
        ? "linear-gradient(180deg, #3a3e48, #22252c)"
        : "#15171c";
  return (
    <span aria-hidden="true" className="flex gap-1">
      {(games ?? Array<null>(5).fill(null)).map((g, i) => (
        <span
          key={i}
          className={`font-title grid h-[26px] w-[26px] place-items-center rounded-full text-sm leading-none ${g ? INK[g.result] : "ghost"}`}
          style={
            g ? { background: background(g.result), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18)" } : undefined
          }
        >
          {g && LETTER[g.result]}
        </span>
      ))}
    </span>
  );
}
