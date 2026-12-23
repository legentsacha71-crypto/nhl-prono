"use client";

import { useCompetition } from "@/components/CompetitionSwitch";
import UnreadDot from "@/components/UnreadDot";
import LeaguePoster from "@/components/leagues/LeaguePoster";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import type { PlayerPoints } from "@/lib/playerPoints";

export type PosterLeague = {
  id: string;
  name: string;
  since: string;
  players: PlayerPoints[];
  // Dernier message d'un autre membre dans le chat.
  lastMessageAt: string | null;
};

// Mes ligues, puis mes amis : une affiche chacune, dans le championnat que
// j'ai choisi.
export default function LeaguePosters({
  leagues,
  friends,
  me,
  choice: initialChoice,
}: {
  leagues: PosterLeague[];
  // Mes amis et moi ; vide : pas encore d'ami.
  friends: PlayerPoints[];
  me: string;
  choice: CompetitionChoice;
}) {
  const choice = useCompetition(initialChoice);
  const suffix = choice === "nhl" ? ", en NHL" : choice === "magnus" ? ", en Magnus" : "";
  return (
    <ul>
      {leagues.map((league) => (
        <li key={league.id}>
          <LeaguePoster
            name={league.name}
            href={`/leagues/${league.id}`}
            players={league.players}
            me={me}
            since={`${league.since}${suffix}`}
            choice={choice}
            note={<UnreadDot leagueId={league.id} lastAt={league.lastMessageAt} text />}
          />
        </li>
      ))}
      {friends.length > 1 && (
        <li>
          <LeaguePoster
            name="Entre amis"
            href="/amis"
            players={friends}
            me={me}
            since={`toute la saison${suffix}`}
            choice={choice}
          />
        </li>
      )}
    </ul>
  );
}
