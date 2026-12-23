import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import Screen, { ScreenTitle } from "@/components/Screen";
import LeagueButtons, { NoLeague } from "@/components/leagues/LeagueButtons";
import LeaguePosters from "@/components/leagues/LeaguePosters";
import { readChoice } from "@/lib/competitionChoice.server";
import { loadFriendships } from "@/lib/friends";
import { getMyLeagues, sinceLabel } from "@/lib/myLeagues";
import { loadPlayerPoints } from "@/lib/ranking";
import { getUnreadCount } from "@/lib/unreadCount";

// Mes ligues : une affiche par ligue, puis mes amis.
export default async function LeaguesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  void getUnreadCount();
  const [{ error }, supabase, user, choice] = await Promise.all([
    searchParams,
    createClient(),
    getCurrentUser(),
    readChoice(),
  ]);
  if (!user) redirect("/login");

  const [leagues, players] = await Promise.all([
    getMyLeagues(supabase, user.id),
    loadFriendships(supabase, user.id).then((links) =>
      loadPlayerPoints(supabase, {
        userIds: [user.id, ...Object.keys(links).filter((id) => links[id].relation === "friend")],
      }).then((r) => r.players),
    ),
  ]);
  const me = players.find((p) => p.id === user.id) ?? { name: "?", avatarUrl: null, favorite: null };

  return (
    <Screen>
      <div className="relative z-[1]">
        <ScreenTitle>{leagues.length > 1 ? "Mes ligues" : "Ma ligue"}</ScreenTitle>
      </div>
      {/* Lien d'invitation qui n'a pas marché (voir /rejoindre). */}
      {error && (
        <p role="alert" className="mx-4 mb-4 text-[17px] leading-[22px] text-alert">
          {error}
        </p>
      )}
      {leagues.length === 0 && <NoLeague me={me} />}
      <div className={leagues.length === 0 ? "pt-9" : undefined}>
        <LeaguePosters
          leagues={leagues.map((l) => ({
            id: l.id,
            name: l.name,
            since: sinceLabel(l.createdAt, "short"),
            players: l.players,
            lastMessageAt: l.lastMessage?.createdAt ?? null,
          }))}
          friends={players}
          me={user.id}
          choice={choice}
        />
      </div>
      {leagues.length > 0 && <LeagueButtons />}
    </Screen>
  );
}
