/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import Link from "next/link";
import { Settings } from "lucide-react";
import PendingLink from "@/components/PendingLink";
import Screen, { SectionTitle } from "@/components/Screen";
import StoreReviewPrompt from "@/components/StoreReviewPrompt";
import Request from "@/components/friends/Request";
import {
  ActivityList,
  EveningResults,
  Ongoing,
  type ActivityEntry,
  type Evening,
  type OngoingPick,
} from "@/components/notifications/Feed";
import { plural } from "@/lib/matchView";

export type FriendRequest = {
  id: string;
  player: { id: string; name: string; avatarUrl: string | null; favorite: string | null };
};

// Notifications : d'abord ce qui attend une réponse, puis les matchs en
// cours, mes résultats soir par soir, et mes potes.
export default function NotificationsScreen({
  unread,
  requests,
  ongoing,
  evenings,
  activity,
  now,
}: {
  unread: number;
  requests: FriendRequest[];
  ongoing: OngoingPick[];
  evenings: Evening[];
  activity: ActivityEntry[];
  now: Date;
}) {
  const empty = requests.length + ongoing.length + evenings.length + activity.length === 0;
  // Un score exact pas encore vu : moment propice pour demander une note.
  const proud = evenings.some((e) => e.picks.some((p) => p.isNew && p.exact));

  return (
    <Screen>
      <div className="flex min-h-14 items-center gap-3 pl-4 pr-1">
        <h1 className="font-poster text-2xl leading-7">Notifications</h1>
        {unread > 0 && (
          <span className="nudge ml-auto text-base text-mute">{plural(unread, "nouvelle", "nouvelles")}</span>
        )}
        <Link
          href="/notifications/reglages"
          aria-label="Réglages des notifications"
          className={`grid h-11 w-11 flex-none place-items-center ${unread > 0 ? "-ml-2" : "ml-auto"}`}
        >
          <Settings size={22} strokeWidth={2.2} aria-hidden="true" />
        </Link>
      </div>

      {requests.length > 0 && (
        <section aria-label="Demandes d’ami" className="space-y-3 px-3 pt-1">
          {requests.map((r) => (
            <Request key={r.id} friendshipId={r.id} player={r.player} />
          ))}
        </section>
      )}

      {ongoing.length > 0 && (
        <section>
          <SectionTitle className={`mb-3 ${requests.length > 0 ? "mt-8" : "mt-2"}`}>En ce moment</SectionTitle>
          <Ongoing picks={ongoing} />
        </section>
      )}

      {proud && <StoreReviewPrompt celebrate />}

      {evenings.length > 0 && (
        <section>
          <SectionTitle className={requests.length + ongoing.length > 0 ? "mt-8" : "mt-2"}>Mes résultats</SectionTitle>
          {evenings.map((evening) => (
            <EveningResults key={evening.day} evening={evening} now={now} />
          ))}
          <p className="mx-4 mt-3 text-[15px] leading-5 text-mute">Scores après 60 minutes de jeu.</p>
        </section>
      )}

      {activity.length > 0 && (
        <section>
          <SectionTitle className={`mb-1 ${requests.length + ongoing.length + evenings.length > 0 ? "mt-9" : "mt-2"}`}>
            Mes potes
          </SectionTitle>
          <ActivityList items={activity} now={now} />
        </section>
      )}

      {empty && (
        <div className="px-6 pt-10 text-center">
          <img
            src="/3d/palet.webp"
            alt=""
            width={150}
            height={150}
            className="reflect mx-auto h-[150px] w-[150px]"
          />
          <h2 className="font-poster mt-4 text-[25px] leading-[31px]">Rien de neuf</h2>
          <p className="mx-auto mb-6 mt-2 max-w-xs text-[17px] leading-[23px] text-soft">
            Fais tes pronos&nbsp;: après chaque match, ton score et tes points arrivent ici.
          </p>
          <PendingLink href="/matches" className="btn-main tap">
            Faire mes pronos
          </PendingLink>
        </div>
      )}
    </Screen>
  );
}
