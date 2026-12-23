import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import PendingLink from "@/components/PendingLink";
import Screen, { ScreenTitle } from "@/components/Screen";
import UnreadDot from "@/components/UnreadDot";
import { NoLeague } from "@/components/leagues/LeagueButtons";
import Puck from "@/components/relief/Puck";
import { messagePreview } from "@/lib/leagueChat";
import { getMyLeagues } from "@/lib/myLeagues";
import { relativeTime } from "@/lib/notificationFeed";
import { getUnreadCount } from "@/lib/unreadCount";

const FACES = 3;

// Icône chat du haut : mes ligues, celle où l'on a parlé en dernier d'abord.
// Une seule ligue : son chat directement.
export default async function ChatPage() {
  void getUnreadCount();
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) redirect("/login");

  const leagues = await getMyLeagues(supabase, user.id);
  if (leagues.length === 1) redirect(`/leagues/${leagues[0].id}/chat`);

  if (leagues.length === 0) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username, avatar_url, favorite_team")
      .eq("id", user.id)
      .maybeSingle();
    return (
      <Screen>
        <div className="relative z-[1]">
          <ScreenTitle>Chat</ScreenTitle>
        </div>
        <NoLeague
          me={{ name: profile?.username ?? "?", avatarUrl: profile?.avatar_url ?? null, favorite: profile?.favorite_team ?? null }}
          text="Chaque ligue a son chat. Crée la tienne, envoie le code à tes potes, et chambrez-vous."
        />
      </Screen>
    );
  }

  const now = new Date();
  const sorted = leagues
    .map((league) => ({ ...league, at: league.lastMessage?.createdAt ?? null }))
    .sort((a, b) => Date.parse(b.at ?? "1970-01-01") - Date.parse(a.at ?? "1970-01-01"));

  return (
    <Screen>
      <ScreenTitle>Chat</ScreenTitle>
      <ul>
        {sorted.map((league) => (
          <li key={league.id} className="border-b border-line">
            <PendingLink
              href={`/leagues/${league.id}/chat`}
              className="flex min-h-[78px] items-center gap-3 px-4 py-2.5"
            >
              <span className="flex w-[72px] flex-none">
                {[...league.players]
                  .sort((a, b) => Number(a.id === user.id) - Number(b.id === user.id))
                  .slice(0, FACES)
                  .map((p, i) => (
                    <Puck
                      key={p.id}
                      name={p.name}
                      avatarUrl={p.avatarUrl}
                      favorite={p.favorite}
                      size={40}
                      className={i > 0 ? "-ml-6" : ""}
                      style={{ zIndex: FACES - i }}
                    />
                  ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-title block truncate text-lg leading-6">{league.name}</span>
                <span className="block truncate text-base leading-5 text-mute">
                  {league.lastMessage ? messagePreview(league.lastMessage) : "Pas encore de message"}
                </span>
              </span>
              <span className="flex flex-none flex-col items-end gap-1.5 self-start pt-1">
                {league.at && <span className="text-sm leading-[18px] text-mute">{relativeTime(league.at, now)}</span>}
                <UnreadDot leagueId={league.id} lastAt={league.at} />
              </span>
            </PendingLink>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
