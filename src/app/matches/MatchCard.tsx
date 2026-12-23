"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { toggleBoost } from "./actions";
import PredictionForm from "./PredictionForm";
import TeamBadge from "@/components/TeamBadge";
import TeamForm from "@/components/TeamForm";
import LiveScore from "@/components/LiveScore";
import LivePoints from "@/components/LivePoints";
import SubmitButton from "@/components/SubmitButton";
import SharePronoButton, { type ShareLeague } from "@/components/SharePronoButton";
import FriendsPicks, { FriendsCount } from "@/components/FriendsPicks";
import { TEAM_TIMEZONES, getTeamColors } from "@/lib/nhlTeams";
import { getMagnusTeamColors } from "@/lib/magnusTeams";
import { formatTime, isFinished, isLive, parisDateKey, type Game } from "@/lib/gameDates";
import type { CardPrediction, FriendPick, League, Stakes, WinPoints } from "@/lib/matchDayTypes";
import type { FormGame } from "@/lib/teamFormTypes";

type FormByTeam = Record<string, FormGame[]>;

// Carte d'un match de la page Matchs, NHL ou Ligue Magnus, selon son état :
// - à venir : points gagnables, pronostic, boost ;
// - en direct : score, pronostic du joueur et ses points si le match
//   finissait maintenant ;
// - terminé : score, pronostic et points gagnés.

const localTimeFormats = new Map<string, Intl.DateTimeFormat>();

function formatLocalTime(iso: string, homeAbbrev: string): string | null {
  const timeZone = TEAM_TIMEZONES[homeAbbrev];
  if (!timeZone) return null;
  let format = localTimeFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone });
    localTimeFormats.set(timeZone, format);
  }
  return format.format(new Date(iso));
}

const noopSubscribe = () => () => {};

// Heure du match chez l'équipe qui reçoit. Calculée seulement sur le
// téléphone : le serveur et le téléphone n'avaient pas toujours les mêmes
// règles d'heure d'été, et l'heure changeait pendant le chargement.
function LocalTime({ iso, homeAbbrev, parisTime }: { iso: string; homeAbbrev: string; parisTime: string }) {
  const localTime = useSyncExternalStore(noopSubscribe, () => formatLocalTime(iso, homeAbbrev), () => null);
  if (!localTime || localTime === parisTime) return null;
  return <span className="text-neutral-500"> · {localTime} heure locale</span>;
}

// Un match est "bientôt" dans les 2h qui précèdent son coup d'envoi : point
// pulsant façon tableau de bord sportif sur sa carte.
function isStartingSoon(iso: string): boolean {
  const diffMs = new Date(iso).getTime() - Date.now();
  return diffMs > 0 && diffMs < 2 * 60 * 60 * 1000;
}

// Barre d'accent aux couleurs des deux équipes en haut de la carte, façon
// scoreboard, sans reproduire de logo (mêmes couleurs que TeamBadge).
function MatchAccentBar({ game, league }: { game: Game; league: League }) {
  const getColors = league === "magnus" ? getMagnusTeamColors : getTeamColors;
  const home = getColors(game.homeTeam.abbrev);
  const away = getColors(game.awayTeam.abbrev);
  return <div className="h-1 w-full opacity-80" style={{ background: `linear-gradient(90deg, ${home.primary}, ${away.primary})` }} />;
}

function VsBadge() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-700 bg-neutral-950 font-display text-xs tracking-wider text-neutral-500">
      VS
    </span>
  );
}

function Pulse() {
  return (
    <span className="relative flex h-2 w-2" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
    </span>
  );
}

function TeamLink({ team, league, form }: { team: Game["homeTeam"]; league: League; form: FormByTeam }) {
  return (
    <Link
      href={`/matches/equipe/${league}/${team.abbrev}`}
      prefetch={false}
      aria-label={`Voir les derniers matchs de ${team.name}`}
      className="flex flex-1 flex-col items-center gap-1.5 rounded-lg transition-opacity active:opacity-70"
    >
      <TeamBadge abbrev={team.abbrev} name={team.name} size={40} league={league} />
      <TeamForm games={form[team.abbrev]} />
      <span className="text-center text-sm font-medium text-neutral-200">{team.name}</span>
    </Link>
  );
}

function StatusChip({ game, league, dayKey }: { game: Game; league: League; dayKey: string }) {
  if (isLive(game)) {
    return (
      <>
        <Pulse />
        <span className="rounded-full bg-red-950/40 px-2.5 py-1 text-xs font-medium text-red-400">EN DIRECT</span>
      </>
    );
  }
  if (isFinished(game)) {
    return (
      <span className="rounded-full bg-neutral-800 px-2.5 py-1 text-xs font-medium text-neutral-400">
        Terminé
        {game.endedIn === "OT" && " · prolongation"}
        {game.endedIn === "SO" && " · tirs au but"}
      </span>
    );
  }
  const time = formatTime(game.startTimeUTC);
  // Match de la nuit (après minuit), rangé avec la soirée de la veille.
  const night = parisDateKey(game.startTimeUTC) !== dayKey;
  return (
    <>
      {isStartingSoon(game.startTimeUTC) && <Pulse />}
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
          game.isProvisional ? "bg-amber-950/40 text-amber-500/80" : "bg-neutral-800 text-neutral-400"
        }`}
      >
        {night && "Cette nuit · "}
        {time}
        {game.isProvisional && " ?"}
        {league === "nhl" && <LocalTime iso={game.startTimeUTC} homeAbbrev={game.homeTeam.abbrev} parisTime={time} />}
      </span>
    </>
  );
}

function PredictionLine({ prediction }: { prediction: CardPrediction }) {
  return (
    <p className="text-center text-xs text-neutral-400">
      Ton prono :{" "}
      <span className="font-display text-sm tracking-wide text-neutral-100">
        {prediction.home_score} - {prediction.away_score}
      </span>
      {prediction.boosted && <span className="text-amber-400"> · 🔥 x2</span>}
    </p>
  );
}

function ResultChip({ prediction }: { prediction: CardPrediction }) {
  if (prediction.points === null) {
    return <p className="text-center text-xs text-neutral-500">⏳ Points en cours de calcul</p>;
  }
  const exact = Boolean(prediction.is_exact_score);
  const won = prediction.points > 0;
  return (
    <div className="flex justify-center">
      <span
        className={`rounded-full px-3 py-1 text-xs font-medium ${
          exact
            ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40"
            : won
              ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
              : "bg-neutral-800 text-neutral-400"
        }`}
      >
        {exact && "🎯 Score exact · "}
        <span className="font-display text-sm tracking-wide">{won ? `+${prediction.points} pts` : "0 pt"}</span>
      </span>
    </div>
  );
}

function WinPointsPreview({ game, winPoints }: { game: Game; winPoints: WinPoints }) {
  const chip = "rounded-full bg-neutral-800 px-2 py-0.5";
  return (
    <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px]">
      <span
        className={`${chip} text-neutral-400`}
        title={`Probabilité de victoire ${game.homeTeam.abbrev} : ${Math.round(winPoints.homeWinProbability * 100)}%`}
      >
        {game.homeTeam.abbrev} <span className="font-medium text-emerald-400">{winPoints.homePoints} pts</span>
      </span>
      <span
        className={`${chip} text-neutral-500`}
        title={`Probabilité de match nul à la fin du temps réglementaire : ${Math.round(winPoints.drawProbability * 100)}%`}
      >
        Nul <span className="font-medium text-emerald-400">{winPoints.drawPoints} pts</span>
      </span>
      <span
        className={`${chip} text-neutral-400`}
        title={`Probabilité de victoire ${game.awayTeam.abbrev} : ${Math.round(winPoints.awayWinProbability * 100)}%`}
      >
        {game.awayTeam.abbrev} <span className="font-medium text-emerald-400">{winPoints.awayPoints} pts</span>
      </span>
    </div>
  );
}

function ShareRow({
  game,
  league,
  prediction,
  leagues,
}: {
  game: Game;
  league: League;
  prediction: CardPrediction;
  leagues: ShareLeague[];
}) {
  return (
    <div className="mt-3 flex justify-center">
      <SharePronoButton
        gameId={game.id}
        homeAbbrev={game.homeTeam.abbrev}
        awayAbbrev={game.awayTeam.abbrev}
        startTime={game.startTimeUTC}
        homeScore={prediction.home_score}
        awayScore={prediction.away_score}
        league={league}
        leagues={leagues}
      />
    </div>
  );
}

export default function MatchCard({
  game,
  league,
  dayKey,
  prediction,
  winPoints,
  stakes,
  form,
  leagues,
  friends,
  friendCount,
  isPremium,
  hidePremiumUpsell,
}: {
  game: Game;
  league: League;
  dayKey: string;
  prediction: CardPrediction | undefined;
  winPoints: WinPoints | null;
  // Points en jeu pour le pronostic du joueur (bon vainqueur, bonus du score
  // exact), pour les points en direct.
  stakes: Stakes | null;
  form: FormByTeam;
  // Ligues du joueur, pour partager son prono dans leur chat.
  leagues: ShareLeague[];
  // Pronos des potes (match commencé) ou leur nombre (match à venir).
  friends: FriendPick[] | undefined;
  friendCount: number | undefined;
  isPremium: boolean;
  hidePremiumUpsell: boolean;
}) {
  const live = isLive(game);
  const finished = isFinished(game);

  return (
    <li className="overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900 shadow-md shadow-black/20">
      <MatchAccentBar game={game} league={league} />
      <div className="p-4">
        <div className="mb-3 flex items-center justify-center gap-1.5">
          <StatusChip game={game} league={league} dayKey={dayKey} />
        </div>
        <div className="flex items-center justify-between gap-1">
          <TeamLink team={game.homeTeam} league={league} form={form} />
          <VsBadge />
          <TeamLink team={game.awayTeam} league={league} form={form} />
        </div>

        {finished && (
          <>
            <p className="mt-3 text-center font-display text-2xl tracking-wide text-neutral-100">
              {game.homeTeam.score ?? "–"} - {game.awayTeam.score ?? "–"}
            </p>
            <div className="mt-3 space-y-2 border-t border-neutral-800 pt-3">
              {prediction ? (
                <>
                  <PredictionLine prediction={prediction} />
                  <ResultChip prediction={prediction} />
                  <ShareRow game={game} league={league} prediction={prediction} leagues={leagues} />
                </>
              ) : (
                <p className="text-center text-xs text-neutral-600">Pas de prono sur ce match</p>
              )}
              {friends && friends.length > 0 && (
                <FriendsPicks gameId={game.id} picks={friends} live={false} initialHome={null} initialAway={null} />
              )}
            </div>
          </>
        )}

        {live && (
          <>
            <LiveScore
              gameId={game.id}
              initialHome={game.homeTeam.score ?? 0}
              initialAway={game.awayTeam.score ?? 0}
              scoreUnavailable={game.scoreUnavailable}
            />
            <div className="mt-3 border-t border-neutral-800 pt-3">
              {prediction ? (
                <>
                  <PredictionLine prediction={prediction} />
                  {stakes && (
                    <LivePoints
                      gameId={game.id}
                      initialHome={game.scoreUnavailable ? null : (game.homeTeam.score ?? 0)}
                      initialAway={game.scoreUnavailable ? null : (game.awayTeam.score ?? 0)}
                      predictedHome={prediction.home_score}
                      predictedAway={prediction.away_score}
                      basePoints={stakes.basePoints}
                      bonus={stakes.bonus}
                      boosted={prediction.boosted}
                    />
                  )}
                  <ShareRow game={game} league={league} prediction={prediction} leagues={leagues} />
                </>
              ) : (
                <p className="text-center text-xs text-neutral-600">Pas de prono sur ce match</p>
              )}
              {friends && friends.length > 0 && (
                <FriendsPicks
                  gameId={game.id}
                  picks={friends}
                  live
                  initialHome={game.scoreUnavailable ? null : (game.homeTeam.score ?? 0)}
                  initialAway={game.scoreUnavailable ? null : (game.awayTeam.score ?? 0)}
                />
              )}
            </div>
          </>
        )}

        {!live && !finished &&
          (game.isProvisional ? (
            <p className="mt-3 text-center text-[11px] text-neutral-600">
              Heure estimée, en attente de confirmation par la ligue
            </p>
          ) : (
            <>
              {winPoints && <WinPointsPreview game={game} winPoints={winPoints} />}
              <PredictionForm
                gameId={game.id}
                startTimeUTC={game.startTimeUTC}
                awayAbbrev={game.awayTeam.abbrev}
                homeAbbrev={game.homeTeam.abbrev}
                initialAwayScore={prediction?.away_score}
                initialHomeScore={prediction?.home_score}
              />
              {prediction &&
                (isPremium ? (
                  <form action={toggleBoost} className="mt-2 flex justify-center">
                    <input type="hidden" name="gameId" value={game.id} />
                    <input type="hidden" name="startTimeUTC" value={game.startTimeUTC} />
                    <SubmitButton
                      className={
                        prediction.boosted
                          ? "rounded-md bg-amber-500 px-3 py-1 text-xs font-medium text-neutral-950 transition-all duration-150 active:scale-[0.97]"
                          : "rounded-md border border-amber-500/40 px-3 py-1 text-xs font-medium text-amber-400 transition-all duration-150 hover:bg-amber-500/10 active:scale-[0.97]"
                      }
                    >
                      {prediction.boosted ? "🔥 Boosté x2 — retirer" : "Booster x2"}
                    </SubmitButton>
                  </form>
                ) : hidePremiumUpsell ? null : (
                  <p className="mt-2 text-center text-[11px] text-neutral-600">🔒 Boost x2 réservé aux membres Premium</p>
                ))}
              {prediction && <ShareRow game={game} league={league} prediction={prediction} leagues={leagues} />}
              {friendCount ? <FriendsCount count={friendCount} /> : null}
            </>
          ))}
      </div>
    </li>
  );
}
