import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { DayStat } from "@/lib/matchDayTypes";

// « Hier soir » sur l'accueil : les points et bons pronos de la dernière
// soirée, et la série de soirées réussies d'affilée.
export default function LastNightCard({
  dayKey,
  stat,
  streak,
}: {
  dayKey: string;
  stat: DayStat | undefined;
  streak: number;
}) {
  const played = stat && stat.graded > 0;
  if (!played && streak < 2) return null;

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 shadow-lg shadow-black/20">
      {played && (
        <Link href={`/matches?jour=${dayKey}`} prefetch={false} className="block p-4 transition-colors active:bg-neutral-800/60">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-neutral-500">Hier soir</p>
              <p className="mt-1 text-sm text-neutral-200">
                {stat.good === 0
                  ? `Aucun bon prono sur ${stat.graded}`
                  : `${stat.good} bon${stat.good > 1 ? "s" : ""} prono${stat.good > 1 ? "s" : ""} sur ${stat.graded}`}
                {stat.exact > 0 && ` · ${stat.exact} 🎯`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <p className={`font-display text-3xl leading-none ${stat.exact > 0 ? "text-amber-300" : stat.points > 0 ? "text-emerald-400" : "text-neutral-500"}`}>
                +{stat.points} <span className="text-base">pts</span>
              </p>
              <ChevronRight size={18} className="text-neutral-600" aria-hidden="true" />
            </div>
          </div>
        </Link>
      )}
      {streak >= 2 && (
        <p className={`flex items-center gap-2 px-4 py-3 text-sm text-orange-200 ${played ? "border-t border-neutral-800" : ""}`}>
          <span className="text-lg" aria-hidden="true">🔥</span>
          <span>
            <span className="font-bold text-orange-300">{streak} soirées de suite</span> avec au moins un bon prono
          </span>
        </p>
      )}
    </div>
  );
}
