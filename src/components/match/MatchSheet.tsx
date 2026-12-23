"use client";

import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Lock, Share2, Target, Zap } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import FormDots, { formLabel } from "./FormDots";
import ShareSheet from "./ShareSheet";
import Crest from "@/components/relief/Crest";
import PickTiles from "@/components/relief/Tiles";
import { Ice, Split, TopShade } from "@/components/relief/Arena";
import { toggleBoost } from "@/app/matches/actions";
import { matchLight, type Light } from "@/lib/light";
import { hourLabel, verdictOf, whenLabel, type MatchItem, type MatchView } from "@/lib/matchView";
import { outcomeOf } from "@/lib/odds";
import { TEAM_TIMEZONES } from "@/lib/nhlTeams";
import { hapticTap } from "@/lib/native";
import type { FormGame } from "@/lib/teamFormTypes";
import type { PlayerContext } from "@/lib/player";

// Fiche d'un match : le score, le détail de mes points, les pronos des potes
// et la forme des deux équipes. S'ouvre en touchant un match commencé, ou
// par « Infos » dans une story.

const FRIENDS_SHOWN = 5;

const noop = () => () => {};
const localTimes = new Map<string, Intl.DateTimeFormat>();

// Heure du match chez l'équipe qui reçoit, calculée seulement sur le
// téléphone : le serveur et lui n'ont pas toujours les mêmes règles d'heure
// d'été.
function useLocalHour(iso: string, homeAbbrev: string): string | null {
  return useSyncExternalStore(
    noop,
    () => {
      const timeZone = TEAM_TIMEZONES[homeAbbrev];
      if (!timeZone) return null;
      let format = localTimes.get(timeZone);
      if (!format) {
        format = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone });
        localTimes.set(timeZone, format);
      }
      const [h, m] = format.format(new Date(iso)).split(":");
      const label = `${Number(h)} h${m === "00" ? "" : ` ${m}`}`;
      return label === hourLabel(iso) ? null : label;
    },
    () => null,
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="text-[15px] leading-[18px] text-mute">{title}</h3>
      {children}
    </section>
  );
}

function Line({ label, value, gold = false }: { label: string; value: string; gold?: boolean }) {
  return (
    <span className="flex items-center justify-end gap-2 leading-[23px]">
      <span className="text-[15px] text-soft">{label}</span>
      <span className={`font-title flex items-center gap-1 text-[17px] ${gold ? "text-gold" : ""}`}>
        {gold && <Target size={16} strokeWidth={2.3} aria-hidden="true" />}
        {value}
      </span>
    </span>
  );
}

function MyPick({ item, view }: { item: MatchItem; view: MatchView }) {
  const { pick, stakes, gain, exact, phase } = view;
  if (!pick) {
    return (
      <p className="pt-4 text-[17px] text-soft">
        {phase === "provisional"
          ? "La ligue n’a pas encore confirmé la date. Tu pourras faire ton prono dès qu’elle sera fixée."
          : phase === "open"
            ? "Tu n’as pas encore fait ton prono."
            : "Tu n’avais pas fait de prono sur ce match."}
      </p>
    );
  }
  const times = view.boosted ? 2 : 1;
  const base = item.prediction?.base_points;
  const bonus = item.prediction?.bonus_points;

  return (
    <div className="flex items-center gap-4 pt-4">
      <span className="text-[15px] leading-[18px] text-mute">
        Ton prono
        <span className="mt-1.5 block">
          <PickTiles home={pick[0]} away={pick[1]} size="xl" />
        </span>
      </span>
      <span className="ml-auto text-right">
        {phase === "open" || phase === "closed" ? (
          stakes && (
            <>
              <Line label={pick[0] === pick[1] ? "Match nul" : "Bon vainqueur"} value={`${stakes.basePoints} pts`} />
              <Line label="Score exact" value={`+${stakes.bonus} pts`} gold />
            </>
          )
        ) : (
          <>
            <span className="block text-[15px] leading-[18px] text-mute">{verdictOf(view)}</span>
            {gain !== null && (
              <span
                className={`font-poster mt-0.5 flex items-center justify-end gap-1.5 text-[29px] leading-9 ${
                  exact ? "text-gold" : gain > 0 ? "" : "text-mute"
                }`}
              >
                {exact && <Target size={23} strokeWidth={2.3} aria-hidden="true" />}
                {gain > 0 ? `+${gain} pts` : "0 pt"}
              </span>
            )}
            {exact && typeof base === "number" && typeof bonus === "number" && bonus > 0 && (
              <span className="block text-[15px] leading-[18px] text-soft">
                {base * times} + {bonus * times} de bonus
              </span>
            )}
          </>
        )}
        {view.boosted && (
          <span className="flex items-center justify-end gap-1 text-[15px] font-semibold leading-5 text-gold">
            <Zap size={15} strokeWidth={2.4} aria-hidden="true" /> Boost x2
          </span>
        )}
      </span>
    </div>
  );
}

function Friends({ item, view }: { item: MatchItem; view: MatchView }) {
  const [all, setAll] = useState(false);
  const count = item.friendCount ?? 0;
  if (view.phase === "open" && count > 0) {
    return (
      <Section title="Tes potes">
        <p className="mt-1 text-[17px] leading-[23px]">
          {count > 1 ? `${count} ont déjà fait leur prono.` : "Un pote a déjà fait son prono."}{" "}
          <span className="text-soft">Tu verras leurs scores au coup d’envoi.</span>
        </p>
      </Section>
    );
  }
  const picks = item.friends ?? [];
  if (picks.length === 0) return null;

  const { regulation, phase } = view;
  const rows = picks
    .map((p) => {
      const right =
        p.points !== null
          ? p.points > 0
          : regulation !== null && outcomeOf(p.home, p.away) === outcomeOf(regulation[0], regulation[1]);
      const exact =
        p.points !== null ? p.exact : right && regulation !== null && p.home === regulation[0] && p.away === regulation[1];
      return { ...p, right, exact };
    })
    .sort(
      (a, b) =>
        (b.points ?? 0) - (a.points ?? 0) ||
        Number(b.exact) - Number(a.exact) ||
        Number(b.right) - Number(a.right) ||
        a.username.localeCompare(b.username),
    );
  const shown = all ? rows : rows.slice(0, FRIENDS_SHOWN);

  return (
    <Section title="Tes potes">
      <ul className="mt-1">
        {shown.map((p) => (
          <li key={p.userId}>
            <Link
              href={`/profil/${p.userId}`}
              prefetch={false}
              className="grid min-h-[46px] grid-cols-[minmax(0,1fr)_auto_84px] items-center gap-3"
            >
              <span className={`truncate text-[17px] font-semibold ${p.right || !regulation ? "" : "text-mute"}`}>
                {p.username}
              </span>
              <PickTiles home={p.home} away={p.away} size="sm" />
              <span
                className={`font-title flex items-center justify-end gap-1 text-base ${
                  p.exact ? "text-gold" : p.right ? "" : "text-mute"
                }`}
              >
                {p.exact && <Target size={15} strokeWidth={2.3} aria-hidden="true" />}
                {p.points !== null
                  ? p.points > 0
                    ? `+${p.points}`
                    : "0"
                  : phase === "live" && regulation
                    ? p.exact
                      ? "exact"
                      : p.right
                        ? "bon"
                        : "raté"
                    : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="h-11 text-base font-semibold text-soft">
          Voir {rows.length - shown.length > 1 ? `les ${rows.length - shown.length} autres` : "le dernier"}
        </button>
      )}
    </Section>
  );
}

function TeamRow({
  item,
  side,
  name,
  light,
  form,
}: {
  item: MatchItem;
  side: "home" | "away";
  name: string;
  light: Light;
  form: FormGame[] | null;
}) {
  const abbrev = side === "home" ? item.game.homeTeam.abbrev : item.game.awayTeam.abbrev;
  return (
    <Link
      href={`/matches/equipe/${item.league}/${abbrev}`}
      prefetch={false}
      aria-label={`${name}, cinq derniers matchs\u00a0: ${formLabel(form)}`}
      className="flex min-h-[50px] items-center gap-2"
    >
      <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{name}</span>
      <FormDots games={form} light={light} />
      <ChevronRight size={19} strokeWidth={2.4} aria-hidden="true" className="-mr-1 flex-none text-mute" />
    </Link>
  );
}

function Teams({ item, view }: { item: MatchItem; view: MatchView }) {
  const [form, setForm] = useState<Record<string, FormGame[]> | null>(null);
  const [failed, setFailed] = useState(false);
  const { league, game } = item;
  const home = game.homeTeam.abbrev;
  const away = game.awayTeam.abbrev;
  const lights = matchLight(league, home, away);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/team-form?ligue=${league}&equipes=${home},${away}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: Record<string, FormGame[]>) => !cancelled && setForm(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [league, home, away]);

  return (
    <Section title="Cinq derniers matchs, après 60 minutes">
      <div className="mt-1">
        <TeamRow item={item} side="home" name={view.homeName} light={lights[0]} form={failed ? [] : (form?.[home] ?? null)} />
        <TeamRow item={item} side="away" name={view.awayName} light={lights[1]} form={failed ? [] : (form?.[away] ?? null)} />
      </div>
    </Section>
  );
}

function Boost({ item, view, player, onChanged }: { item: MatchItem; view: MatchView; player: PlayerContext; onChanged?: () => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (view.phase !== "open" || !view.pick) return null;
  if (!player.isPremium) {
    if (player.hidePremiumUpsell) return null;
    return (
      <p className="mt-6 flex items-center gap-2 text-[15px] text-mute">
        <Lock size={16} strokeWidth={2.2} aria-hidden="true" /> Boost x2 réservé aux membres Premium
      </p>
    );
  }
  function toggle() {
    void hapticTap();
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.set("gameId", String(item.game.id));
      form.set("startTimeUTC", item.game.startTimeUTC);
      try {
        await toggleBoost(form);
        onChanged?.();
      } catch {
        setError("Le boost n’a pas pu être changé. Réessaie.");
      }
    });
  }
  return (
    <div className="mt-6 flex items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[17px] font-semibold">
          <Zap size={18} strokeWidth={2.3} aria-hidden="true" className="text-gold" /> Boost x2
        </span>
        <span className={`block text-[15px] leading-[19px] ${error ? "text-alert" : "text-mute"}`}>
          {error ?? "Un seul match par semaine."}
        </span>
      </span>
      <button type="button" disabled={pending} onClick={toggle} className="btn-soft tap min-h-11 disabled:opacity-60">
        {view.boosted ? "Retirer" : "Booster"}
      </button>
    </div>
  );
}

export default function MatchSheet({
  item,
  view,
  today,
  player,
  onClose,
  onChanged,
}: {
  item: MatchItem;
  view: MatchView;
  today: string;
  player: PlayerContext;
  onClose: () => void;
  // Données du match modifiées côté serveur (boost) : à recharger.
  onChanged?: () => void;
}) {
  const [sharing, setSharing] = useState(false);
  const { league, game } = item;
  const { phase, score, regulation, overtime, outcome } = view;
  const lights = matchLight(league, game.homeTeam.abbrev, game.awayTeam.abbrev);
  const homeOn = outcome !== "away";
  const awayOn = outcome !== "home";
  const localHour = useLocalHour(game.startTimeUTC, game.homeTeam.abbrev);
  const started = phase === "live" || phase === "finished";
  const status =
    phase === "finished"
      ? game.endedIn === "SO"
        ? "Terminé aux tirs au but"
        : overtime
          ? "Terminé en prolongation"
          : "Terminé"
      : phase === "open" || phase === "provisional"
        ? whenLabel(game.startTimeUTC, today)
        : view.status;

  const crest = (side: "home" | "away", on: boolean) => (
    <Crest
      abbrev={side === "home" ? game.homeTeam.abbrev : game.awayTeam.abbrev}
      side={side}
      size={132}
      className={`absolute top-[34px] ${side === "home" ? "-left-1" : "-right-1"}`}
      style={{ filter: on ? "drop-shadow(0 14px 14px rgba(0,0,0,0.42))" : "brightness(0.4) saturate(0.6)" }}
    />
  );

  return (
    <>
      <BottomSheet
        label={`${view.homeName} contre ${view.awayName}`}
        onClose={onClose}
        hero={
          <div className="relative h-[206px] overflow-hidden">
            <Split lights={lights} home={homeOn ? 1 : 0} away={awayOn ? 1 : 0} />
            <TopShade height={70} />
            <Ice style={{ left: -50, right: -50, bottom: -34, height: 110, opacity: 0.6 }} />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-24"
              style={{ background: "linear-gradient(180deg, transparent, #1c1f25)" }}
            />
            <p className="absolute left-4 top-[19px] flex items-center gap-2 text-[15px] font-semibold leading-5">
              {phase === "live" && <span className="live-dot" />}
              {status}
            </p>
            {crest("home", homeOn)}
            {crest("away", awayOn)}
            {started && (
              <span className="score font-poster absolute inset-x-0 top-[74px] text-center text-[46px] leading-[50px]">
                {score ? `${score[0]}-${score[1]}` : "–"}
              </span>
            )}
            {overtime && regulation && (
              <span className="absolute inset-x-0 top-[132px] text-center text-sm font-semibold leading-[17px]">
                {regulation[0]}-{regulation[1]} après
                <br />
                60 minutes
              </span>
            )}
            <span className="font-title absolute inset-x-4 bottom-3 flex justify-between gap-3 text-[17px] leading-5">
              <span style={{ opacity: homeOn ? 1 : 0.66 }}>{view.homeName}</span>
              <span className="text-right" style={{ opacity: awayOn ? 1 : 0.66 }}>
                {view.awayName}
              </span>
            </span>
          </div>
        }
      >
        <MyPick item={item} view={view} />
        <Boost item={item} view={view} player={player} onChanged={onChanged} />
        {view.pick && (
          <button
            type="button"
            onClick={() => {
              void hapticTap();
              setSharing(true);
            }}
            className="btn-soft tap mt-6 w-full"
          >
            <span className="flex items-center gap-2">
              <Share2 size={18} strokeWidth={2.3} aria-hidden="true" /> Partager mon prono
            </span>
          </button>
        )}
        <Friends item={item} view={view} />
        <Teams item={item} view={view} />
        <p className="mt-6 text-[15px] leading-5 text-mute">
          On compte le score après 60 minutes de jeu.
          {!started && view.table && " Les points sont estimés\u00a0: ils peuvent bouger un peu d’ici la fin du match."}
          {!started && localHour && ` Là-bas, il sera ${localHour}.`}
        </p>
      </BottomSheet>
      {sharing && <ShareSheet item={item} view={view} leagues={player.leagues} onClose={() => setSharing(false)} />}
    </>
  );
}

