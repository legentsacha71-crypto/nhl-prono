import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import { RowsGhost } from "@/components/Ghosts";
import Screen, { SectionTitle } from "@/components/Screen";
import DuelHero from "@/components/players/DuelHero";
import FriendAction, { RemoveFriend } from "@/components/players/FriendAction";
import PlayedPicks from "@/components/players/PlayedPicks";
import SeasonBets from "@/components/profile/SeasonBets";
import { isPlayerId, loadFriendship } from "@/lib/friends";
import { loadPickCounts, loadPlayedPicks } from "@/lib/playedPicks";
import { placePlayers } from "@/lib/playerPoints";
import { loadPlayerPoints } from "@/lib/ranking";
import { loadSeasonBets } from "@/lib/seasonBets";
import { getUnreadCount } from "@/lib/unreadCount";

// La page d'un autre joueur, qu'on ouvre en touchant son nom n'importe où :
// lui contre moi, puis ses derniers pronos. Jamais ses pronos à venir, ni ses
// paris de la saison avant le résultat : la base ne les montre à personne.
export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  void getUnreadCount();
  const [{ id }, supabase, user] = await Promise.all([params, createClient(), getCurrentUser()]);
  if (!user) redirect("/login");
  if (id === user.id) redirect("/profil");
  if (!isPlayerId(id)) notFound();

  const now = new Date();
  const [{ players }, friendship, mine, theirs, bets] = await Promise.all([
    loadPlayerPoints(supabase),
    loadFriendship(supabase, user.id, id),
    loadPickCounts(supabase, user.id),
    loadPickCounts(supabase, id),
    loadSeasonBets(supabase, id, now),
  ]);
  const settled = bets.filter((bet) => bet.state === "resolved" && bet.pick);
  const placed = placePlayers(players, "total", "tout");
  const me = placed.find((p) => p.player.id === user.id);
  const them = placed.find((p) => p.player.id === id);
  if (!them) notFound();
  // Compte créé avec Apple / Google sans pseudo encore choisi.
  if (!me) redirect("/choisir-pseudo");

  return (
    <Screen>
      <DuelHero
        me={{ player: me.player, rank: me.rank, counts: mine }}
        them={{ player: them.player, rank: them.rank, counts: theirs }}
        total={players.length}
      />
      <FriendAction playerId={id} name={them.player.name} friendship={friendship} />
      <SectionTitle className="mb-3 mt-8">Ses derniers pronos</SectionTitle>
      <Suspense fallback={<RowsGhost rows={4} />}>
        <LastPicks supabase={supabase} playerId={id} name={them.player.name} now={now} />
      </Suspense>
      {settled.length > 0 && (
        <>
          <SectionTitle>Ses paris de la saison</SectionTitle>
          <SeasonBets bets={settled} mine={false} />
        </>
      )}
      {friendship?.relation === "friend" && <RemoveFriend friendshipId={friendship.id} name={them.player.name} />}
    </Screen>
  );
}

async function LastPicks({
  supabase,
  playerId,
  name,
  now,
}: {
  supabase: SupabaseClient;
  playerId: string;
  name: string;
  now: Date;
}) {
  const picks = await loadPlayedPicks(supabase, playerId, 6);
  if (picks.length === 0) {
    return <p className="px-4 text-[17px] leading-[23px] text-soft">{name} n’a encore aucun prono joué.</p>;
  }
  return (
    <>
      <PlayedPicks picks={picks} now={now} />
      <p className="mx-4 mt-3.5 text-[15px] leading-5 text-mute">Scores après 60 minutes de jeu.</p>
    </>
  );
}
