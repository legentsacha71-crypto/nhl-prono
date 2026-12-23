"use client";

import { useDeferredValue, useState } from "react";
import { Check, Search } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import Crest from "@/components/relief/Crest";
import { rowLight, teamLight } from "@/lib/light";
import { BET_OPTIONS, type BetKind, type BetOption } from "@/lib/seasonBets";

const TEXTS: Record<BetKind, { title: string; search: string; none: string }> = {
  cup: { title: "Qui gagne la Coupe\u00a0?", search: "Chercher une équipe", none: "Aucune équipe de ce nom." },
  scorer: { title: "Meilleur buteur\u00a0?", search: "Chercher un joueur", none: "Aucun joueur de ce nom." },
};

// Sans accents ni majuscules : « pastrnak » trouve « Pastrňák ».
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Choisir un pari de la saison : toucher une ligne l'enregistre.
export default function BetSheet({
  kind,
  pick,
  onChoose,
  onClose,
}: {
  kind: BetKind;
  pick: BetOption | null;
  onChoose: (option: BetOption) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const wanted = plain(useDeferredValue(query).trim());
  const texts = TEXTS[kind];
  const found = BET_OPTIONS[kind].filter((o) => plain(o.label).includes(wanted));

  return (
    <BottomSheet title={texts.title} onClose={onClose}>
      <p className="mb-3 text-[17px] leading-[23px] text-soft">Plus ton choix est osé, plus il rapporte.</p>
      <div className="relative">
        <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-[15px] text-mute" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={texts.search}
          aria-label={texts.search}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="field !pl-[42px] [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      <ul className="-mx-2 mt-2 h-[50dvh] overflow-y-auto overscroll-contain">
        {found.map((option) => {
          const on = option.id === pick?.id;
          return (
            <li key={option.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChoose(option)}
                className="flex h-[58px] w-full items-center gap-2.5 rounded-2xl px-2 text-left active:bg-white/5"
                style={{ background: on ? rowLight(teamLight("nhl", option.team), "home") : undefined }}
              >
                <Crest abbrev={option.team} side="home" size={48} lazy />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold leading-[21px]">{option.label}</span>
                  <span className={`block text-[15px] leading-[19px] ${on ? "text-[#e8eaee]" : "text-mute"}`}>
                    {option.probability === undefined
                      ? "Gros outsider"
                      : `${option.probability.toLocaleString("fr-FR")} % de chances`}
                  </span>
                </span>
                {on && <Check size={20} strokeWidth={2.8} aria-hidden="true" className="flex-none" />}
                <span className="font-title flex-none text-[17px]">+{option.points}</span>
              </button>
            </li>
          );
        })}
        {found.length === 0 && <li className="px-2 py-4 text-base text-mute">{texts.none}</li>}
      </ul>
    </BottomSheet>
  );
}
