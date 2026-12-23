import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import { RowsGhost } from "@/components/Ghosts";
import Legal from "@/components/Legal";
import PendingLink from "@/components/PendingLink";
import Screen, { SectionTitle } from "@/components/Screen";
import PlayedPicks from "@/components/players/PlayedPicks";
import NextRing from "@/components/profile/NextRing";
import Nights from "@/components/profile/Nights";
import ProfileHero from "@/components/profile/ProfileHero";
import SeasonBets from "@/components/profile/SeasonBets";
import { formatPoints } from "@/lib/formatPoints";
import { plural } from "@/lib/matchView";
import { loadPlayedPicks } from "@/lib/playedPicks";
import { ordinal, placePlayers } from "@/lib/playerPoints";
import { loadMyRecord, type MyRecord, type Tally } from "@/lib/profile";
import { loadPlayerPoints } from "@/lib/ranking";
import { loadSeasonBets } from "@/lib/seasonBets";
import { getUnreadCount } from "@/lib/unreadCount";
import { deleteAccount } from "./actions";

// Mon profil : mon total sous la lumière de mon équipe, mes chiffres, le
// prochain anneau, mes nuits, mes derniers pronos et mes paris de la saison.
export default async function ProfilePage() {
  void getUnreadCount();
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) redirect("/login");

  const now = new Date();
  const [{ players }, record, bets] = await Promise.all([
    loadPlayerPoints(supabase),
    loadMyRecord(supabase, user.id, now),
    loadSeasonBets(supabase, user.id, now),
  ]);
  const me = placePlayers(players, "total", "tout").find((p) => p.player.id === user.id);
  // Compte créé avec Apple / Google sans pseudo encore choisi.
  if (!me) redirect("/choisir-pseudo");
  const { player, points, rank } = me;

  return (
    <Screen>
      <ProfileHero
        name={player.name}
        avatarUrl={player.avatarUrl}
        favorite={player.favorite}
        points={points}
        place={
          points > 0 ? `${ordinal(rank)} sur ${formatPoints(players.length)} joueurs` : "Pas encore au classement"
        }
      />

      <section aria-label="Mes pronos" className="grid grid-cols-3 gap-3.5 px-4 pt-2.5">
        <Figure
          value={formatPoints(record.all.played)}
          label="Pronos joués"
          note={record.all.upcoming > 0 ? `${record.all.upcoming} à venir` : "aucun à venir"}
        />
        <Figure
          value={formatPoints(record.all.good)}
          label={record.all.good > 1 ? "Bons pronos" : "Bon prono"}
          note={record.all.played > 0 ? `${percent(record.all.good, record.all)} de réussite` : undefined}
        />
        <Figure
          value={formatPoints(record.all.exact)}
          label={record.all.exact > 1 ? "Scores exacts" : "Score exact"}
          note={record.all.played > 0 ? `${percent(record.all.exact, record.all)} des pronos` : undefined}
          gold={record.all.exact > 0}
        />
      </section>

      <SectionTitle>Prochain anneau</SectionTitle>
      <NextRing points={points} />

      {record.nights.length > 0 && (
        <>
          <SectionTitle>Mes 30 dernières nuits</SectionTitle>
          <Nights nights={record.nights} />
        </>
      )}

      <SectionTitle>Mes derniers pronos</SectionTitle>
      {record.all.played > 0 ? (
        <Suspense fallback={<RowsGhost rows={5} />}>
          <LastPicks supabase={supabase} userId={user.id} now={now} />
        </Suspense>
      ) : (
        <div className="px-4">
          <p className="mb-4 text-[17px] leading-[23px] text-soft">
            {record.all.upcoming > 0
              ? `Tu as ${plural(record.all.upcoming, "prono")} à venir. Reviens ici après les matchs.`
              : "Ils s’afficheront ici dès la fin des matchs."}
          </p>
          <PendingLink href="/matches" className="btn-main tap">
            {record.all.upcoming > 0 ? "Voir les matchs" : "Faire mon premier prono"}
          </PendingLink>
        </div>
      )}

      {/* Inscrit une fois la saison commencée : rien à montrer. */}
      {bets.some((bet) => bet.pick || bet.state === "open") && (
        <>
          <SectionTitle>Mes paris de la saison</SectionTitle>
          <SeasonBets bets={bets} />
        </>
      )}

      {record.all.played > 0 && (
        <>
          <SectionTitle>NHL et Magnus</SectionTitle>
          <Comparison record={record} nhl={player.nhl} magnus={player.magnus} />
        </>
      )}

      <Legal className="mt-9 px-4" />
      <div className="px-4 pt-1">
        <DeleteAccountForm deleteAccount={deleteAccount} />
      </div>
    </Screen>
  );
}

function percent(part: number, { played }: Tally): string {
  return `${played > 0 ? Math.round((part / played) * 100) : 0} %`;
}

function Figure({ value, label, note, gold = false }: { value: string; label: string; note?: string; gold?: boolean }) {
  return (
    <p className="min-w-0">
      <span className={`font-poster block text-[27px] leading-[34px] ${gold ? "text-gold" : ""}`}>{value}</span>
      <span className="block text-[15px] leading-[19px]">{label}</span>
      {note && <span className="block text-[15px] leading-[19px] text-mute">{note}</span>}
    </p>
  );
}

async function LastPicks({ supabase, userId, now }: { supabase: SupabaseClient; userId: string; now: Date }) {
  const picks = await loadPlayedPicks(supabase, userId, 5);
  return (
    <>
      <PlayedPicks picks={picks} now={now} />
      <p className="mx-4 mt-3 text-[15px] leading-5 text-mute">Scores après 60 minutes de jeu.</p>
    </>
  );
}

function Comparison({ record, nhl, magnus }: { record: MyRecord; nhl: number; magnus: number }) {
  const rows: [string, string, string, string][] = [
    ["Points", formatPoints(nhl), formatPoints(magnus), formatPoints(nhl + magnus)],
    ...(
      [
        ["Pronos joués", (t) => formatPoints(t.played)],
        ["Bons pronos", (t) => formatPoints(t.good)],
        ["Réussite", (t) => (t.played > 0 ? percent(t.good, t) : "–")],
        ["Scores exacts", (t) => formatPoints(t.exact)],
      ] as [string, (t: Tally) => string][]
    ).map(([label, show]): [string, string, string, string] => [
      label,
      show(record.nhl),
      show(record.magnus),
      show(record.all),
    ]),
  ];
  return (
    <table className="mx-4 w-[calc(100%-2rem)] border-collapse text-base">
      <thead>
        <tr className="text-mute">
          <th scope="col" className="h-[34px]">
            <span className="sr-only">Statistique</span>
          </th>
          {["NHL", "Magnus", "Total"].map((name) => (
            <th key={name} scope="col" className="text-right font-medium">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, ...values]) => (
          <tr key={label} className="border-t border-line">
            <th scope="row" className="py-2.5 text-left font-medium">
              {label}
            </th>
            {values.map((value, i) => (
              <td
                key={i}
                className={`py-2.5 text-right ${i === 2 ? "font-title" : "text-[17px] font-semibold"}`}
              >
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
