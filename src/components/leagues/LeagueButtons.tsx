"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import LeagueSheet, { type SheetKind } from "@/components/leagues/LeagueSheet";
import LeagueStage, { freeSpot, SPOT, type Me } from "@/components/leagues/LeagueStage";
import { hapticTap } from "@/lib/native";

function useLeagueSheet() {
  const [kind, setKind] = useState<SheetKind | null>(null);
  return {
    open: (next: SheetKind) => {
      void hapticTap();
      setKind(next);
    },
    sheet: kind && <LeagueSheet kind={kind} onClose={() => setKind(null)} />,
  };
}

// Sous mes ligues.
export default function LeagueButtons() {
  const { open, sheet } = useLeagueSheet();
  return (
    <div className="mx-3 mt-1 grid grid-cols-2 gap-3">
      <button type="button" onClick={() => open("create")} className="btn-soft tap !px-2">
        Créer une ligue
      </button>
      <button type="button" onClick={() => open("join")} className="btn-soft tap !px-2">
        J’ai un code
      </button>
      {sheet}
    </div>
  );
}

// Pas encore de ligue : le podium attend mes potes.
export function NoLeague({
  me,
  text = "Crée ta ligue, envoie-leur le code, et voyez qui a le meilleur flair cette saison.",
}: {
  me: Me;
  text?: string;
}) {
  const { open, sheet } = useLeagueSheet();
  return (
    <>
      <LeagueStage me={me}>
        {([1, 2] as const).map((step) => (
          <button key={step} type="button" aria-label="Créer ma ligue" onClick={() => open("create")} {...freeSpot(step)}>
            <span className={SPOT}>
              <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
            </span>
          </button>
        ))}
      </LeagueStage>
      <div className="px-4 pt-[22px] text-center">
        <h2 className="font-poster text-[25px] leading-[31px]">Il manque tes potes</h2>
        <p className="mx-1.5 mb-6 mt-2 text-[17px] leading-[23px] text-soft">
          {text}
        </p>
        <button type="button" onClick={() => open("create")} className="btn-main tap">
          Créer ma ligue
        </button>
        <button type="button" onClick={() => open("join")} className="btn-soft tap mt-3 w-full">
          J’ai déjà un code
        </button>
      </div>
      {sheet}
    </>
  );
}
