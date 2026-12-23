import { CirclePlay, Target, Timer, Trophy, X, type LucideIcon } from "lucide-react";
import Legal from "@/components/Legal";

const RULES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: CirclePlay,
    title: "Devine le score",
    text: "Touche l’équipe qui gagne, puis ajuste le score. Tu peux le changer jusqu’au début du match.",
  },
  {
    icon: Trophy,
    title: "Bon vainqueur",
    text: "Tu marques des points. Moins l’équipe était favorite, plus tu en marques.",
  },
  {
    icon: Target,
    title: "Score exact",
    text: "Un bonus en plus, de 15 à 300 points\u00a0: plus le score était rare, plus il est gros.",
  },
  {
    icon: X,
    title: "Mauvais vainqueur",
    text: "0 point.",
  },
  {
    icon: Timer,
    title: "60 minutes",
    text: "On compte le score après 60 minutes de jeu, sans la prolongation ni les tirs au but. À 2-2 après le 3e tiers, le bon prono est 2-2, même si une équipe gagne ensuite.",
  },
];

export function RulesList({ legal = true }: { legal?: boolean }) {
  return (
    <>
      <ul className="space-y-4">
        {RULES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3.5">
            <span
              className="relief grid h-11 w-11 flex-none place-items-center rounded-[14px]"
              style={{ background: "linear-gradient(180deg, #343842, #17191e)" }}
            >
              <Icon
                size={21}
                strokeWidth={2.2}
                aria-hidden="true"
                className={title === "Score exact" ? "text-gold" : undefined}
              />
            </span>
            <span className="text-base leading-[21px] text-soft">
              <span className="font-title block text-[17px] leading-[22px] text-ink">{title}</span>
              {text}
            </span>
          </li>
        ))}
      </ul>
      {legal && <Legal className="mt-5" />}
    </>
  );
}
