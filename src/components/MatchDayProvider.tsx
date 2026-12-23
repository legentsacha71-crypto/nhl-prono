"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { addDays } from "@/lib/gameDates";
import type { MatchDay } from "@/lib/matchDayTypes";

// Soir choisi dans la page Matchs, et ses matchs. Le premier vient du
// serveur ; ensuite, changer de soir ne charge que ses matchs
// (/api/match-day), sans recharger la page. Les jours déjà vus restent en
// mémoire, et les deux voisins du jour affiché sont préchargés : passer à
// hier ou demain est instantané. Un jour vu il y a plus d'une minute est
// rafraîchi en arrière-plan (scores, matchs qui commencent).

const FRESH_MS = 60_000;

type Entry = { data: MatchDay; at: number };

type Ctx = {
  // Le jour dont on parle (spokenDay).
  today: string;
  day: string;
  data: MatchDay | null;
  failed: boolean;
  select: (day: string) => void;
  retry: () => void;
};

const MatchDayContext = createContext<Ctx | null>(null);

export function useMatchDay(): Ctx {
  const ctx = useContext(MatchDayContext);
  if (!ctx) throw new Error("useMatchDay hors de MatchDayProvider");
  return ctx;
}

export default function MatchDayProvider({
  initial,
  today,
  children,
}: {
  initial: MatchDay;
  today: string;
  children: ReactNode;
}) {
  const [day, setDay] = useState(initial.day);
  const [cache, setCache] = useState<Map<string, Entry>>(() => new Map([[initial.day, { data: initial, at: Date.now() }]]));
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const cacheRef = useRef(cache);
  const inflight = useRef(new Set<string>());

  useEffect(() => {
    cacheRef.current = cache;
  }, [cache]);

  // Page rafraîchie par le serveur (ex. prono enregistré) : données à jour
  // pour son jour.
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setCache((c) => new Map(c).set(initial.day, { data: initial, at: Date.now() }));
  }

  const load = useCallback((target: string, force = false) => {
    const entry = cacheRef.current.get(target);
    if (inflight.current.has(target) || (!force && entry && Date.now() - entry.at < FRESH_MS)) return;
    inflight.current.add(target);
    fetch(`/api/match-day?jour=${target}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<MatchDay>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        setCache((c) => new Map(c).set(target, { data, at: Date.now() }));
        setFailed((f) => {
          if (!f.has(target)) return f;
          const next = new Set(f);
          next.delete(target);
          return next;
        });
      })
      .catch(() => setFailed((f) => new Set(f).add(target)))
      .finally(() => inflight.current.delete(target));
  }, []);

  const select = useCallback(
    (target: string) => {
      setDay(target);
      // Adresse à jour sans recharger : un rafraîchissement garde le jour.
      window.history.replaceState(null, "", `/matches?jour=${target}`);
      load(target);
    },
    [load],
  );

  // Les voisins du jour affiché, une fois ses matchs là.
  const ready = cache.has(day);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      load(addDays(day, -1));
      load(addDays(day, 1));
    }, 300);
    return () => clearTimeout(timer);
  }, [day, ready, load]);

  const value: Ctx = {
    today,
    day,
    data: cache.get(day)?.data ?? null,
    failed: failed.has(day) && !cache.has(day),
    select,
    retry: () => load(day, true),
  };
  return <MatchDayContext.Provider value={value}>{children}</MatchDayContext.Provider>;
}
