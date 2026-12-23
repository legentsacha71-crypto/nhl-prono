"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { ArrowUp, Target } from "lucide-react";
import { sendMessage } from "@/app/leagues/[id]/chat/actions";
import MiniMatch from "@/components/match/MiniMatch";
import PendingLink from "@/components/PendingLink";
import Puck from "@/components/relief/Puck";
import PickTiles from "@/components/relief/Tiles";
import { markSeen } from "@/lib/chatSeen";
import { isMagnusGameId } from "@/lib/competition";
import { matchDayKey } from "@/lib/gameDates";
import { MESSAGE_MAX_LENGTH, type ChatMessage, type ExactScoreEvent, type PronoShare } from "@/lib/leagueChat";
import type { Light } from "@/lib/light";
import { hourLabel, ofPlayer } from "@/lib/matchView";
import { hapticTap } from "@/lib/native";
import { outcomeOf } from "@/lib/odds";
import { teamShortName } from "@/lib/teamNames";
import { getTextEntryFocus, subscribeTextEntryFocus } from "@/lib/textEntryFocus";

// Le chat d'une ligue : bulles groupées par auteur, jours séparés, nouveaux
// messages relus toutes les quelques secondes tant que la page est ouverte,
// et la barre de saisie au-dessus des onglets (au-dessus du clavier pendant
// la saisie, la barre des onglets s'efface alors).

const POLL_MS = 4000;
// Deux messages du même joueur à moins de 5 min forment un seul bloc.
const GROUP_MS = 5 * 60 * 1000;
const PENDING_PREFIX = "pending-";

const TIME = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" });
const DAY_LABEL = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});
const SHORT_DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

const dayOf = (iso: string) => DAY_KEY.format(new Date(iso));
const isPending = (m: ChatMessage) => m.id.startsWith(PENDING_PREFIX);

function dayLabel(iso: string, now: Date): string {
  const key = dayOf(iso);
  if (key === DAY_KEY.format(now)) return "Aujourd’hui";
  if (key === DAY_KEY.format(new Date(now.getTime() - 86400000))) return "Hier";
  const label = DAY_LABEL.format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  const all = [...byId.values()];
  const sent = all.filter((m) => !isPending(m));
  sent.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return [...sent, ...all.filter(isPending)];
}

function sameGroup(a: ChatMessage | undefined, b: ChatMessage | undefined): boolean {
  if (!a || !b || a.exact || b.exact || a.userId !== b.userId) return false;
  if (dayOf(a.createdAt) !== dayOf(b.createdAt)) return false;
  return Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) < GROUP_MS;
}

const distanceToBottom = () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY;

function scrollToBottom(behavior: ScrollBehavior) {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
}

export default function Chat({
  leagueId,
  me,
  light,
  initialMessages,
}: {
  leagueId: string;
  // Mon id, et la lumière de mon équipe préférée : la couleur de mes bulles.
  me: string;
  light: Light;
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const typing = useSyncExternalStore(subscribeTextEntryFocus, getTextEntryFocus, () => false);
  const input = useRef<HTMLInputElement>(null);
  // Vrai tant que la lecture est en bas : les nouveaux messages restent alors
  // visibles. Remonter dans la conversation l'arrête.
  const stick = useRef(true);
  const opened = useRef(false);

  const lastSentAt = messages.findLast((m) => !isPending(m))?.createdAt;
  const last = useRef(lastSentAt);
  useEffect(() => {
    last.current = lastSentAt;
  }, [lastSentAt]);

  // Rafraîchissement tant que l'appli est au premier plan.
  useEffect(() => {
    let stopped = false;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      const after = last.current ? `?after=${encodeURIComponent(last.current)}` : "";
      const res = await fetch(`/api/leagues/${leagueId}/messages${after}`, { cache: "no-store" });
      if (!res.ok) return;
      const { messages: fresh } = (await res.json()) as { messages: ChatMessage[] };
      if (stopped || fresh.length === 0) return;
      setMessages((current) => merge(current, fresh));
    }
    const tick = () => void poll().catch(() => {});
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [leagueId]);

  // Le clavier qui s'ouvre réduit la fenêtre : on reste en bas.
  useEffect(() => {
    const onScroll = () => {
      stick.current = distanceToBottom() < 200;
    };
    const onResize = () => {
      if (stick.current) scrollToBottom("instant");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // À l'ouverture, directement en bas ; ensuite, en glissant.
  useEffect(() => {
    if (stick.current) scrollToBottom(opened.current ? "smooth" : "instant");
    opened.current = true;
    if (lastSentAt) markSeen(leagueId, lastSentAt);
  }, [messages, lastSentAt, leagueId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    const pendingId = `${PENDING_PREFIX}${Date.now()}`;
    const pending: ChatMessage = {
      id: pendingId,
      userId: me,
      username: "",
      avatarUrl: null,
      favorite: null,
      createdAt: new Date().toISOString(),
      body,
      exact: null,
      prono: null,
    };
    setText("");
    setError(null);
    stick.current = true;
    setMessages((current) => merge(current, [pending]));
    try {
      const sent = await sendMessage(leagueId, body);
      void hapticTap();
      setMessages((current) =>
        merge(
          current.filter((m) => m.id !== pendingId),
          [sent],
        ),
      );
    } catch {
      setMessages((current) => current.filter((m) => m.id !== pendingId));
      setText(body);
      setError("Message pas envoyé. Vérifie ta connexion et réessaie.");
    }
    input.current?.focus();
  }

  return (
    <div className="px-3 pb-[84px]">
      {messages.length === 0 && (
        <div className="px-4 pt-20 text-center">
          <h2 className="font-poster text-[25px] leading-[31px]">Lance la discussion</h2>
          <p className="mt-2 text-[17px] leading-[23px] text-soft">
            Les scores exacts trouvés dans la ligue s’afficheront aussi ici.
          </p>
        </div>
      )}
      <ol>
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayOf(prev.createdAt) !== dayOf(m.createdAt);
          const first = !sameGroup(prev, m);
          return (
            <li key={m.id} className={newDay ? "" : first ? "pt-3.5" : "pt-1"}>
              {newDay && (
                <p className="pb-3 pt-6 text-center text-[15px] leading-5 text-mute">{dayLabel(m.createdAt, now)}</p>
              )}
              {m.exact ? (
                <Exact message={m} event={m.exact} mine={m.userId === me} />
              ) : (
                <Message
                  message={m}
                  mine={m.userId === me}
                  light={light}
                  first={first}
                  last={!sameGroup(m, messages[i + 1])}
                />
              )}
            </li>
          );
        })}
      </ol>

      <form
        onSubmit={onSubmit}
        className="fixed inset-x-0 z-40 transition-[bottom] duration-200 motion-reduce:transition-none"
        style={{ bottom: typing ? 0 : "var(--bar-bottom)" }}
      >
        <div
          className="mx-auto max-w-md px-3 pt-7"
          style={{
            background: "linear-gradient(180deg, transparent, #07080a 30px)",
            // Le cercle de l'onglet actif dépasse de la barre de 24 px.
            paddingBottom: typing ? 10 : 34,
          }}
        >
          {error && (
            <p role="alert" className="pb-2 text-center text-base text-alert">
              {error}
            </p>
          )}
          <div className="well flex items-center rounded-[27px] p-[5px] pl-5 focus-within:outline focus-within:outline-2 focus-within:outline-accent">
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MESSAGE_MAX_LENGTH}
              enterKeyHint="send"
              placeholder="Ton message"
              aria-label="Ton message"
              className="h-11 min-w-0 flex-1 bg-transparent text-[17px] text-ink placeholder:text-mute"
              // Le contour de la barre entière remplace celui du champ.
              style={{ outline: "none" }}
            />
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label="Envoyer"
              className="tap ml-2 grid h-11 w-11 flex-none place-items-center rounded-full text-[#05070a] disabled:text-mute"
              style={{
                background: text.trim()
                  ? "linear-gradient(180deg, oklch(75% 0.15 235), oklch(68.5% 0.169 237.3) 60%)"
                  : "#1b1e25",
              }}
            >
              <ArrowUp size={22} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

const EDGE = "inset 0 1px 0 rgba(255,255,255,0.16), 0 2px 0 #020304";
const THEIRS: CSSProperties = { background: "linear-gradient(180deg, #292c35, #1b1d23)", boxShadow: EDGE };

function Message({
  message: m,
  mine,
  light,
  first,
  last,
}: {
  message: ChatMessage;
  mine: boolean;
  light: Light;
  first: boolean;
  last: boolean;
}) {
  const time = (
    <span className="mt-1 px-1 text-sm leading-[18px] text-mute">
      {isPending(m) ? "Envoi…" : TIME.format(new Date(m.createdAt))}
    </span>
  );
  if (mine) {
    return (
      <div className="flex flex-col items-end">
        {m.prono ? (
          <Prono prono={m.prono} label="Mon prono" />
        ) : (
          <Bubble
            // Voile sombre : le blanc se lit sur toutes les couleurs.
            style={{
              background: `linear-gradient(rgba(7,8,10,0.3), rgba(7,8,10,0.3)), linear-gradient(170deg, ${light[1]}, ${light[2]})`,
              boxShadow: EDGE,
              opacity: isPending(m) ? 0.6 : 1,
            }}
            className={last ? "rounded-br-[7px]" : ""}
          >
            {m.body}
          </Bubble>
        )}
        {last && time}
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <span className="flex w-8 flex-none flex-col justify-end pb-[22px]">
        {last && <Puck name={m.username} avatarUrl={m.avatarUrl} favorite={m.favorite} size={32} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start">
        {first && <span className="mb-1 px-1 text-[15px] font-semibold leading-[19px] text-soft">{m.username}</span>}
        {m.prono ? (
          <Prono prono={m.prono} label={`Prono ${ofPlayer(m.username)}`} />
        ) : (
          <Bubble style={THEIRS} className={last ? "rounded-bl-[7px]" : ""}>
            {m.body}
          </Bubble>
        )}
        {last && time}
      </span>
    </div>
  );
}

function Bubble({ style, className, children }: { style: CSSProperties; className: string; children: ReactNode }) {
  return (
    <p
      className={`max-w-[80%] whitespace-pre-wrap rounded-[20px] px-3.5 py-2 text-[17px] leading-[22px] text-white [overflow-wrap:anywhere] ${className}`}
      style={style}
    >
      {children}
    </p>
  );
}

// Prono partagé depuis Matchs : en le touchant, on va voir le match.
function Prono({ prono: p, label }: { prono: PronoShare; label: string }) {
  const [home, away] = [teamShortName(p.league, p.homeAbbrev), teamShortName(p.league, p.awayAbbrev)];
  return (
    <PendingLink
      href={`/matches?jour=${matchDayKey(p.startTime)}`}
      prefetch={false}
      aria-label={`${label}\u00a0: ${home} ${p.homeScore}, ${away} ${p.awayScore}. Voir le match`}
      className="tap block max-w-full"
    >
      <MiniMatch league={p.league} home={p.homeAbbrev} away={p.awayAbbrev}>
        <PickTiles home={p.homeScore} away={p.awayScore} size="sm" />
        <span className="whitespace-nowrap text-sm leading-[17px] text-[#e3e6eb]">
          {SHORT_DAY.format(new Date(p.startTime))}, {hourLabel(p.startTime)}
        </span>
      </MiniMatch>
    </PendingLink>
  );
}

// Publié par l'appli quand un membre trouve un score exact.
function Exact({ message, event: e, mine }: { message: ChatMessage; event: ExactScoreEvent; mine: boolean }) {
  const league = isMagnusGameId(e.gameId) ? "magnus" : "nhl";
  return (
    <div className="flex flex-col items-center py-1.5">
      <p className="mb-2 flex items-center gap-1.5 px-2 text-base leading-5 text-soft">
        <Target size={17} strokeWidth={2.3} aria-hidden="true" className="flex-none text-gold" />
        <span>
          <span className="font-semibold text-ink">{mine ? "Tu" : message.username}</span> {mine ? "as" : "a"} trouvé le
          score exact
        </span>
      </p>
      <span className="sr-only">
        {teamShortName(league, e.homeAbbrev)} {e.homeScore}, {teamShortName(league, e.awayAbbrev)} {e.awayScore}, +
        {e.points} points
      </span>
      <span aria-hidden="true" className="block max-w-full">
        <MiniMatch
          league={league}
          home={e.homeAbbrev}
          away={e.awayAbbrev}
          outcome={outcomeOf(e.homeScore, e.awayScore)}
        >
          <span className="score font-poster whitespace-nowrap text-[27px] leading-[30px]">
            {e.homeScore}-{e.awayScore}
          </span>
          <span className="-mt-[3px] whitespace-nowrap text-[15px] font-semibold leading-[18px] text-gold">
            +{e.points} pts
          </span>
        </MiniMatch>
      </span>
    </div>
  );
}
