import type { LucideIcon } from "lucide-react";

// Ce qu'on y gagne, une ligne par avantage (fenêtres d'ouverture de l'appli).
export default function PerkList({ perks }: { perks: { icon: LucideIcon; text: string }[] }) {
  return (
    <ul className="mt-5 space-y-3">
      {perks.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3.5">
          <span
            className="relief grid h-11 w-11 flex-none place-items-center rounded-[14px]"
            style={{ background: "linear-gradient(180deg, #343842, #17191e)" }}
          >
            <Icon size={21} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-[17px] leading-[22px]">{text}</span>
        </li>
      ))}
    </ul>
  );
}
