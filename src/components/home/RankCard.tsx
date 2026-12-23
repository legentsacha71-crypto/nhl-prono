import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { LeaguePlace, Place } from "@/lib/home";

// « Ta place » sur l'accueil : rang au classement général et dans chaque
// ligue, avec les places gagnées ou perdues depuis la nuit dernière.

function ordinal(rank: number): string {
  return rank === 1 ? "1er" : `${rank}e`;
}

function Change({ change }: { change: number }) {
  if (change > 0) return <span className="text-xs font-semibold text-emerald-400">▲ {change}</span>;
  if (change < 0) return <span className="text-xs font-semibold text-red-400">▼ {-change}</span>;
  // Pas de mouvement : rien (un « = » gris ressemblait à un bug).
  return null;
}

export default function RankCard({ general, leagues }: { general: Place | null; leagues: LeaguePlace[] }) {
  if (!general && leagues.length === 0) return null;
  const moved = (general?.change ?? 0) !== 0 || leagues.some((l) => l.change !== 0);
  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-4 shadow-lg shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-neutral-500">Ta place</p>
      {general && (
        <Link href="/ranking" prefetch={false} className="mt-2 flex items-center justify-between gap-3 transition-opacity active:opacity-70">
          <p className="text-sm text-neutral-300">
            <span className="text-3xl font-black leading-none text-neutral-50">{ordinal(general.rank)}</span> sur{" "}
            {general.total} joueurs
          </p>
          <span className="flex items-center gap-2">
            <Change change={general.change} />
            <ChevronRight size={18} className="text-neutral-600" aria-hidden="true" />
          </span>
        </Link>
      )}
      {leagues.length > 0 && (
        <ul className="mt-3 divide-y divide-neutral-800 border-t border-neutral-800">
          {leagues.map((league) => (
            <li key={league.id}>
              <Link
                href={`/leagues/${league.id}`}
                prefetch={false}
                className="flex items-center justify-between gap-3 py-2.5 transition-opacity active:opacity-70"
              >
                <span className="min-w-0 truncate text-sm text-neutral-200">{league.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-sm text-neutral-400">
                    <span className="font-semibold text-neutral-100">{ordinal(league.rank)}</span> / {league.total}
                  </span>
                  <Change change={league.change} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {moved && <p className="mt-2 text-[11px] text-neutral-600">▲▼ : places gagnées ou perdues depuis hier</p>}
    </div>
  );
}
