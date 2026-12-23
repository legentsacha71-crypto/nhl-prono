import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { MessageCircle, Plus } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import BackLink from "@/components/BackLink";
import { RowsGhost } from "@/components/Ghosts";
import PendingLink from "@/components/PendingLink";
import Screen from "@/components/Screen";
import UnreadDot from "@/components/UnreadDot";
import LeagueBestPicks from "@/components/leagues/BestPicks";
import CodeBox from "@/components/leagues/CodeBox";
import InviteButton from "@/components/leagues/Invite";
import LeagueSettings from "@/components/leagues/LeagueSettings";
import LeagueStage, { freeSpot, SPOT } from "@/components/leagues/LeagueStage";
import Race from "@/components/ranking/Race";
import { readChoice } from "@/lib/competitionChoice.server";
import { fitText } from "@/lib/fitText";
import { isPlayerId } from "@/lib/friends";
import { lastMessagesByLeague } from "@/lib/leagueChat";
import { sinceLabel } from "@/lib/myLeagues";
import { loadLeaguePoints } from "@/lib/ranking";
import { getUnreadCount } from "@/lib/unreadCount";

// Une ligue : la course entre ses membres. Tout le monde y part de 0 le jour
// de sa création.
export default async function LeaguePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  void getUnreadCount();
  const [{ id }, { tab }, supabase, user, choice] = await Promise.all([
    params,
    searchParams,
    createClient(),
    getCurrentUser(),
    readChoice(),
  ]);
  if (!user) redirect("/login");
  // Ancienne adresse du chat, encore utilisée par les notifications.
  if (tab === "chat") redirect(`/leagues/${id}/chat`);
  if (!isPlayerId(id)) notFound();

  const [{ data: league }, { data: members }, lastMessages] = await Promise.all([
    supabase.from("leagues").select("id, name, code, owner_id, created_at").eq("id", id).maybeSingle(),
    supabase.from("league_members").select("user_id").eq("league_id", id),
    lastMessagesByLeague(supabase, [id], user.id),
  ]);
  const memberIds = (members ?? []).map((m) => m.user_id as string);
  if (!league || !memberIds.includes(user.id)) notFound();

  const since = new Date(league.created_at);
  const players = await loadLeaguePoints(supabase, memberIds, since);
  const me = players.find((p) => p.id === user.id);
  const alone = players.length < 2;
  const settings = league.owner_id === user.id && (
    <LeagueSettings id={league.id} name={league.name} others={memberIds.length - 1} />
  );
  const title = (
    <h1
      className="font-poster line-clamp-tight min-w-0 flex-1 leading-[1.18] [overflow-wrap:anywhere]"
      // Deux lignes au plus, à côté des boutons.
      style={fitText(league.name, alone ? 480 : 290, 24)}
    >
      {league.name}
    </h1>
  );

  if (alone) {
    return (
      <Screen>
        <div className="relative z-[1] flex min-h-14 items-center pl-0.5 pr-4">
          <BackLink href="/leagues" label="Mes ligues" />
          {title}
        </div>
        <LeagueStage me={me ?? { name: "?", avatarUrl: null, favorite: null }}>
          {([1, 2] as const).map((step) => {
            const spot = freeSpot(step);
            return (
              <span key={step} className={spot.className} style={spot.style}>
                <InviteButton name={league.name} code={league.code} label="Inviter un pote" className="grid h-full w-full place-items-center">
                  <span className={SPOT}>
                    <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </InviteButton>
              </span>
            );
          })}
        </LeagueStage>
        <div className="px-4 pb-5 pt-[22px] text-center">
          <h2 className="font-poster text-[25px] leading-[31px]">Ta ligue est prête</h2>
          <p className="mx-1.5 mb-6 mt-2 text-[17px] leading-[23px] text-soft">
            Envoie le lien à tes potes. Un appui et ils y sont.
          </p>
          <InviteButton name={league.name} code={league.code} className="btn-main tap">
            Inviter mes potes
          </InviteButton>
        </div>
        <CodeBox code={league.code} />
        {settings}
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="relative z-[1] flex min-h-14 items-center pl-0.5 pr-2">
        <BackLink href="/leagues" label="Mes ligues" />
        {title}
        <PendingLink
          href={`/leagues/${league.id}/chat`}
          aria-label="Chat de la ligue"
          className="relative grid h-11 w-11 flex-none place-items-center"
        >
          <MessageCircle size={24} strokeWidth={2.2} aria-hidden="true" />
          <UnreadDot
            leagueId={league.id}
            lastAt={lastMessages.get(league.id)?.createdAt ?? null}
            className="absolute right-[7px] top-[7px]"
          />
        </PendingLink>
        <InviteButton name={league.name} code={league.code} className="btn-soft tap ml-1 !min-h-11 flex-none !rounded-[15px] !px-[15px] !text-[15px]">
          Inviter
        </InviteButton>
      </div>
      <Race players={players} me={user.id} choice={choice} since={sinceLabel(league.created_at)} />
      <Suspense fallback={<RowsGhost rows={2} />}>
        <LeagueBestPicks supabase={supabase} players={players} since={since} me={user.id} />
      </Suspense>
      <section>
        <h2 className="font-title mx-4 mb-2.5 mt-[26px] text-lg leading-6">Fais venir un pote</h2>
        <CodeBox code={league.code} />
      </section>
      {settings}
    </Screen>
  );
}
