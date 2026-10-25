import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import Countdown from "./Countdown";
import { addDays } from "@/lib/gameDates";
import { dayTitle } from "@/lib/matchDayTypes";

// « Ce soir » sur l'accueil : la prochaine chose à faire. Les matchs du
// prochain jour où l'on peut parier, combien sont déjà pronostiqués, le
// temps avant le premier coup d'envoi, et le bouton pour y aller.
export default function TonightCard({
  dayKey,
  today,
  games,
  open,
  predicted,
  openPredicted,
  firstStart,
  firstTime,
}: {
  dayKey: string;
  today: string;
  // Matchs du jour, matchs encore ouverts aux pronos, pronos faits (en tout
  // et parmi les matchs ouverts).
  games: number;
  open: number;
  predicted: number;
  openPredicted: number;
  firstStart: string | null;
  // Jamais pronostiqué : on l'accueille.
  firstTime: boolean;
}) {
  const title =
    dayKey === today ? "Ce soir" : dayKey === addDays(today, 1) ? "Demain" : dayTitle(dayKey);
  const remaining = open - openPredicted;
  const done = remaining === 0;

  return (
    <Link
      href={`/matches?jour=${dayKey}`}
      prefetch={false}
      className={`block w-full max-w-md rounded-2xl border p-4 shadow-lg shadow-black/20 transition-transform active:scale-[0.98] ${
        done ? "border-neutral-800 bg-neutral-900" : "border-sky-500/50 bg-sky-500/10"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-300">{title}</p>
      <p className="mt-1 text-lg font-bold text-neutral-50">
        {firstTime
          ? "Ton premier prono t'attend 🏒"
          : done
            ? "Tous tes pronos sont faits ✅"
            : `${remaining} match${remaining > 1 ? "s" : ""} à pronostiquer`}
      </p>
      <p className="mt-0.5 text-xs text-neutral-400">
        {games} match{games > 1 ? "s" : ""} · {predicted} prono{predicted > 1 ? "s" : ""} fait{predicted > 1 ? "s" : ""}
      </p>
      {firstStart && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-300">
          <CalendarClock size={14} className="text-sky-400" aria-hidden="true" />
          Premier match <span className="font-semibold text-neutral-100"><Countdown start={firstStart} /></span>
        </p>
      )}
      <span
        className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold ${
          done ? "bg-neutral-800 text-neutral-200" : "bg-sky-500 text-neutral-950"
        }`}
      >
        {done ? "Voir mes pronos" : "Pronostiquer"}
        <ArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
