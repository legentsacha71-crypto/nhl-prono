"use client";

import { ChevronDown } from "lucide-react";
import { hapticTap } from "@/lib/native";
import type { Period } from "@/lib/playerPoints";

const COLUMNS: { key: Period; label: string; place: string }[] = [
  { key: "week", label: "Semaine", place: "right-[78px]" },
  { key: "total", label: "Total", place: "right-1.5" },
];

// En-tête collant d'un classement de joueurs. Ses deux colonnes servent à
// trier : pas besoin d'un deuxième sélecteur.
export default function Columns({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  return (
    <div
      className="sticky top-[var(--bar-top)] z-10 h-11"
      style={{ background: "linear-gradient(180deg, #07080a 92%, rgba(7,8,10,0))" }}
    >
      <span aria-hidden="true" className="absolute left-4 top-3 text-[15px] leading-5 text-mute">
        Joueur
      </span>
      {COLUMNS.map(({ key, label, place }) => {
        const on = period === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            aria-label={key === "week" ? "Classer sur la semaine" : "Classer sur le total"}
            onClick={() => {
              if (on) return;
              void hapticTap();
              onChange(key);
            }}
            className={`absolute top-0 flex h-11 min-w-[70px] items-center justify-end gap-0.5 px-2.5 text-[15px] font-semibold ${place} ${
              on ? "text-white" : "text-mute"
            }`}
          >
            {on && <ChevronDown size={17} strokeWidth={2.8} aria-hidden="true" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
