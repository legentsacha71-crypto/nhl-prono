import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import BackLink from "@/components/BackLink";
import PendingLink from "@/components/PendingLink";
import Screen from "@/components/Screen";
import Chat from "@/components/chat/Chat";
import Puck from "@/components/relief/Puck";
import { fitText } from "@/lib/fitText";
import { isPlayerId } from "@/lib/friends";
import { loadMessages } from "@/lib/leagueChat";
import { playerLight } from "@/lib/light";
import { getUnreadCount } from "@/lib/unreadCount";

// Palets des membres montrés en haut du chat.
const FACES = 4;

export default async function LeagueChatPage({ params }: { params: Promise<{ id: string }> }) {
  void getUnreadCount();
  const [{ id }, supabase, user] = await Promise.all([params, createClient(), getCurrentUser()]);
  if (!user) redirect("/login");
  if (!isPlayerId(id)) notFound();

  const [{ data: league }, { data: members }, messages] = await Promise.all([
    supabase.from("leagues").select("id, name").eq("id", id).maybeSingle(),
    supabase.from("league_members").select("user_id").eq("league_id", id),
    loadMessages(supabase, id),
  ]);
  const memberIds = (members ?? []).map((m) => m.user_id as string);
  if (!league || !memberIds.includes(user.id)) notFound();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, favorite_team")
    .in("id", memberIds);
  const players = profiles ?? [];

  return (
    <Screen>
      <div className="sticky top-[var(--bar-top)] z-30 flex h-14 items-center bg-night/95 pl-0.5 pr-3 backdrop-blur">
        <BackLink href={`/leagues/${league.id}`} label={league.name} />
        <h1
          className="font-poster line-clamp-tight min-w-0 flex-1 pr-2 leading-[1.18] [overflow-wrap:anywhere]"
          style={fitText(league.name, 200, 24)}
        >
          {league.name}
        </h1>
        <PendingLink
          href={`/leagues/${league.id}`}
          aria-label="Voir la ligue"
          className="flex min-h-11 flex-none items-center"
        >
          {players.slice(0, FACES).map((p, i) => (
            <Puck
              key={p.id}
              name={p.username}
              avatarUrl={p.avatar_url}
              favorite={p.favorite_team}
              size={32}
              eager
              className={i > 0 ? "-ml-2.5" : ""}
            />
          ))}
        </PendingLink>
      </div>
      <Chat
        leagueId={league.id}
        me={user.id}
        light={playerLight(players.find((p) => p.id === user.id)?.favorite_team)}
        initialMessages={messages}
      />
    </Screen>
  );
}
