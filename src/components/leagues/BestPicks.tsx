import type { SupabaseClient } from "@supabase/supabase-js";
import PendingLink from "@/components/PendingLink";
import { PlayedPickRow } from "@/components/players/PlayedPicks";
import Puck from "@/components/relief/Puck";
import { playerLight, rivalLight } from "@/lib/light";
import { loadBestPicks } from "@/lib/playedPicks";
import type { PlayerPoints } from "@/lib/playerPoints";

// Une requête par membre : au-delà, seulement les mieux classés.
const MAX = 10;

// Le prono qui a rapporté le plus à chaque membre depuis la création de la
// ligue, du plus beau au moins beau.
export default async function LeagueBestPicks({
  supabase,
  players,
  since,
  me,
}: {
  supabase: SupabaseClient;
  players: PlayerPoints[];
  since: Date;
  me: string;
}) {
  const scorers = players
    .filter((p) => p.nhl + p.magnus > 0)
    .sort((a, b) => b.nhl + b.magnus - (a.nhl + a.magnus))
    .slice(0, MAX);
  if (scorers.length === 0) return null;
  const picks = await loadBestPicks(
    supabase,
    scorers.map((p) => p.id),
    since,
  );
  const best = scorers
    .flatMap((player) => {
      const pick = picks.get(player.id);
      return pick ? [{ player, pick }] : [];
    })
    .sort((a, b) => b.pick.points - a.pick.points);
  if (best.length === 0) return null;
  const mine = players.find((p) => p.id === me)?.favorite;
  const now = new Date();

  return (
    <section>
      <h2 className="font-title mx-4 mb-2.5 mt-[26px] text-lg leading-6">
        {players.length > MAX ? "Les plus beaux coups" : "Le plus beau coup de chacun"}
      </h2>
      <ul>
        {best.map(({ player, pick }) => (
          <li key={player.id} className="mb-3">
            <h3>
              <PendingLink
                href={player.id === me ? "/profil" : `/profil/${player.id}`}
                prefetch={false}
                className="flex min-h-11 items-center gap-2 px-4 text-base font-semibold"
              >
                <Puck
                  name={player.name}
                  avatarUrl={player.avatarUrl}
                  light={player.id === me ? playerLight(mine) : rivalLight(mine, player.favorite)}
                  size={26}
                />
                {player.name}
              </PendingLink>
            </h3>
            <div className="px-3">
              <PlayedPickRow pick={pick} now={now} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
