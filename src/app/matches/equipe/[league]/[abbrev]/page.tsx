import { notFound } from "next/navigation";
import BackLink from "@/components/BackLink";
import Legal from "@/components/Legal";
import Screen from "@/components/Screen";
import SeasonGames from "@/components/teams/SeasonGames";
import FormDots, { formLabel } from "@/components/match/FormDots";
import { Ice, TopShade } from "@/components/relief/Arena";
import Crest from "@/components/relief/Crest";
import { lit, teamLight } from "@/lib/light";
import { plural } from "@/lib/matchView";
import { MAGNUS_TEAMS, getMagnusTeamName } from "@/lib/magnusTeams";
import { NHL_TEAMS, getTeamName } from "@/lib/nhlTeams";
import { getMagnusStandings, getNhlStandings, type StandingRow } from "@/lib/standings";
import { FORM_LENGTH, getTeamResults, type FormGame } from "@/lib/teamForm";
import type { League } from "@/lib/matchDayTypes";
import { getUnreadCount } from "@/lib/unreadCount";

// Une équipe : sa place, ses victoires et ses défaites, et tous ses matchs
// de la saison.

const PLACE: Record<string, string> = {
  "Conférence de l'Est": "de la Conférence Est",
  "Conférence de l'Ouest": "de la Conférence Ouest",
  "Saison régulière": "de la Ligue Magnus",
};

const place = (rank: number) => `${rank}${rank === 1 ? "re" : "e"}`;

// « 6e de la Conférence Est, 4e de sa division ».
async function loadPlace(league: League, abbrev: string): Promise<{ row: StandingRow; label: string } | null> {
  const [main, divisions] = league === "nhl" ? (await getNhlStandings()).global : await getMagnusStandings();
  const table = main?.tables.find((t) => t.rows.some((r) => r.abbrev === abbrev));
  const row = table?.rows.find((r) => r.abbrev === abbrev);
  if (!table || !row) return null;
  const division = divisions?.tables.flatMap((t) => t.rows).find((r) => r.abbrev === abbrev);
  return {
    row,
    label: `${place(row.rank)} ${PLACE[table.title] ?? ""}${division ? `, ${place(division.rank)} de sa division` : ""}`,
  };
}

// Victoires et défaites, prolongations comprises.
function record(games: FormGame[]) {
  const wins = games.filter((g) => g.teamScore > g.opponentScore);
  const losses = games.filter((g) => g.teamScore < g.opponentScore);
  const extra = (list: FormGame[]) => list.filter((g) => g.decidedIn !== "REG").length;
  return { wins: wins.length, losses: losses.length, extraWins: extra(wins), extraLosses: extra(losses) };
}

function Figure({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm leading-[18px] text-mute">{label}</dt>
      <dd className="font-poster text-[27px] leading-[34px]">{value}</dd>
      <dd className="text-sm leading-[18px] text-mute">{sub}</dd>
    </div>
  );
}

export default async function TeamPage({ params }: { params: Promise<{ league: string; abbrev: string }> }) {
  void getUnreadCount();
  const { league, abbrev: raw } = await params;
  const abbrev = raw.toUpperCase();
  if (league !== "nhl" && league !== "magnus") notFound();
  if (!(league === "nhl" ? NHL_TEAMS : MAGNUS_TEAMS).some((t) => t.abbrev === abbrev)) notFound();

  const name = league === "nhl" ? getTeamName(abbrev) : getMagnusTeamName(abbrev);
  const [results, standing] = await Promise.all([
    getTeamResults(league, abbrev).catch(() => null),
    loadPlace(league, abbrev).catch(() => null),
  ]);
  const light = teamLight(league, abbrev);
  const games = results ?? [];
  const recent = games.slice(-FORM_LENGTH);
  const total = record(games);
  const split = [
    { label: "À domicile", ...record(games.filter((g) => g.home)) },
    { label: "À l’extérieur", ...record(games.filter((g) => !g.home)) },
  ];
  const extra = (n: number) => (n > 0 ? `${n} après 60 min` : "toutes en 60 min");

  return (
    <Screen>
      <div className="relative h-[286px] overflow-hidden">
        <span aria-hidden="true" className="absolute inset-0" style={{ background: lit(light, 50) }} />
        <span aria-hidden="true" className="mist absolute -inset-x-10 bottom-4 top-0 opacity-90" />
        <Ice style={{ left: -60, right: -60, bottom: -30, height: 150, opacity: 0.6 }} />
        <TopShade height={70} />
        <span className="absolute left-0.5 top-1.5">
          <BackLink href="/matches/equipes" label="Retour aux équipes" />
        </span>
        <Crest
          abbrev={abbrev}
          side="home"
          size={190}
          className="absolute left-[calc(50%-95px)] top-1"
          style={{ filter: "drop-shadow(0 16px 16px rgba(0,0,0,0.45))" }}
        />
        <div className="absolute inset-x-4 bottom-5 text-center">
          <h1 className="font-poster text-balance text-[25px] leading-[30px]">{name}</h1>
          {standing && <p className="mt-1 text-[17px] font-semibold leading-[22px]">{standing.label}</p>}
        </div>
      </div>

      {results === null ? (
        <p className="px-6 pt-8 text-center text-[17px] leading-[23px] text-soft">
          Ses matchs n’ont pas pu être chargés. Réessaie dans quelques minutes.
        </p>
      ) : games.length === 0 ? (
        <p className="px-6 pt-8 text-center text-[17px] leading-[23px] text-soft">
          Cette équipe n’a pas encore joué cette saison.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3.5 px-4 pt-3">
            <Figure label="Victoires" value={total.wins} sub={extra(total.extraWins)} />
            <Figure label="Défaites" value={total.losses} sub={extra(total.extraLosses)} />
            {standing && (
              <Figure
                label="Points"
                value={standing.row.points}
                sub={`en ${plural(standing.row.gamesPlayed, "match", "matchs")}`}
              />
            )}
          </dl>
          <dl className="mt-6 px-4">
            {split.map((s) => (
              <div key={s.label} className="flex min-h-11 items-center justify-between gap-3 border-b border-line text-[17px]">
                <dt className="text-soft">{s.label}</dt>
                <dd className="font-semibold">
                  {plural(s.wins, "victoire")}, {plural(s.losses, "défaite")}
                </dd>
              </div>
            ))}
            <div className="flex min-h-[52px] items-center justify-between gap-3 text-[17px]">
              <dt className="text-soft">
                Cinq derniers, <span className="whitespace-nowrap">après 60 min</span>
              </dt>
              <dd>
                <span className="sr-only">{formLabel(recent)}</span>
                <FormDots games={recent} light={light} />
              </dd>
            </div>
          </dl>
          <SeasonGames league={league} abbrev={abbrev} games={[...games].reverse()} />
        </>
      )}
      <Legal className="mt-9 px-4" />
    </Screen>
  );
}
