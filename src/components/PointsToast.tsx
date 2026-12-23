"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Target, X } from "lucide-react";
import { isBarePath } from "@/lib/barePaths";
import { msUntilRollEnds } from "@/lib/pointsRoll";

type Item = { id: string; points: number; exact: boolean };
type Toast = { points: number; count: number; exact: number };

const SHOW_MS = 6000;
const MIN_CHECK_INTERVAL_MS = 60_000;

function storageKey(userId: string) {
  return `lnh:points-annonces:${userId}`;
}

// Compare les pronos notés récemment à ceux déjà annoncés sur cet appareil.
// Premier passage (rien de mémorisé) : on mémorise sans rien annoncer, pour ne
// pas afficher d'un coup les points de toute la semaine. Si le stockage est
// indisponible (navigation privée...), on n'annonce rien plutôt que de
// répéter la même annonce à chaque ouverture.
function takeNew(userId: string, items: Item[]): Item[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    localStorage.setItem(
      storageKey(userId),
      JSON.stringify(items.map((item) => item.id)),
    );
    if (raw === null) return [];
    const seen = new Set<string>(JSON.parse(raw));
    return items.filter((item) => !seen.has(item.id));
  } catch {
    return [];
  }
}

// Bandeau qui glisse depuis le haut à l'ouverture de l'appli quand des pronos
// ont été notés depuis la dernière visite : « +212 pts, 3 matchs notés,
// 1 score exact ». Vérifie au chargement et au retour au premier plan
// (l'appli reste souvent ouverte en arrière-plan pendant les matchs).
export default function PointsToast() {
  const pathname = usePathname();
  const router = useRouter();
  const hidden = isBarePath(pathname);
  const [toast, setToast] = useState<Toast | null>(null);
  const [leaving, setLeaving] = useState(false);
  const lastCheck = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setLeaving(true);
  }, []);

  const check = useCallback(async () => {
    if (Date.now() - lastCheck.current < MIN_CHECK_INTERVAL_MS) return;
    lastCheck.current = Date.now();
    try {
      const res = await fetch("/api/recent-points", { cache: "no-store" });
      if (!res.ok) return;
      const { userId, items } = (await res.json()) as {
        userId: string;
        items: Item[];
      };
      const fresh = takeNew(userId, items);
      if (fresh.length === 0) return;
      // Sur l'accueil, les nouveaux points tournent d'abord dans le compteur
      // (page rafraîchie) ; l'alerte n'arrive qu'une fois les rouleaux
      // arrêtés, pour ne pas annoncer le même gain deux fois à la fois.
      if (pathname === "/") {
        router.refresh();
        await new Promise((resolve) => setTimeout(resolve, 700));
        const wait = msUntilRollEnds();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait + 250));
      }
      setLeaving(false);
      setToast({
        points: fresh.reduce((sum, item) => sum + item.points, 0),
        count: fresh.length,
        exact: fresh.filter((item) => item.exact).length,
      });
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(dismiss, SHOW_MS);
    } catch {
      // réseau indisponible : on réessaiera au prochain retour dans l'appli
    }
  }, [dismiss, pathname, router]);

  useEffect(() => {
    if (hidden) return;
    const initial = setTimeout(check, 800);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(initial);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hidden, check]);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  if (!toast || hidden) return null;

  const { points, count, exact } = toast;

  return (
    <div
      role="status"
      aria-live="polite"
      onAnimationEnd={() => {
        if (leaving) {
          setToast(null);
          setLeaving(false);
        }
      }}
      className={`fixed inset-x-3 top-[calc(env(safe-area-inset-top)+6px)] z-[70] mx-auto max-w-md ${
        leaving ? "animate-toast-out" : "animate-toast-in"
      }`}
    >
      <div
        className="flex items-center rounded-[20px] pl-4 pr-1"
        style={{
          background: "linear-gradient(180deg, #2a2e36, #191c21)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 2px 0 #020304, 0 18px 40px rgba(0,0,0,0.6)",
        }}
      >
        <Link href="/notifications" onClick={dismiss} className="flex min-h-[66px] min-w-0 flex-1 items-center gap-3.5">
          <span
            className={`font-poster whitespace-nowrap text-[25px] leading-8 ${
              exact > 0 ? "text-gold" : points > 0 ? "text-ink" : "text-mute"
            }`}
          >
            {points > 0 ? `+${points}` : "0"} {points > 1 ? "pts" : "pt"}
          </span>
          <span className="min-w-0 text-[15px] leading-[19px]">
            <span className="block font-semibold">
              {count} {count > 1 ? "matchs comptés" : "match compté"}
            </span>
            <span className={`flex items-center gap-1 ${exact > 0 ? "text-gold" : "text-mute"}`}>
              {exact > 0 ? (
                <>
                  <Target size={15} strokeWidth={2.3} aria-hidden="true" />
                  {exact} {exact > 1 ? "scores exacts" : "score exact"}
                </>
              ) : points > 0 ? (
                "voir le détail"
              ) : (
                "ça ira mieux la prochaine fois"
              )}
            </span>
          </span>
        </Link>
        <button type="button" onClick={dismiss} aria-label="Fermer" className="grid h-11 w-11 flex-none place-items-center text-mute">
          <X size={20} strokeWidth={2.3} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
