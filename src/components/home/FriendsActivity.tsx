import Link from "next/link";
import type { Activity } from "@/lib/home";
import { relativeTime } from "@/lib/notificationFeed";

// L'activité des potes sur l'accueil : scores exacts trouvés et nouveaux
// venus dans les ligues du joueur, ces deux derniers jours.
export default function FriendsActivity({ items, now }: { items: Activity[]; now: Date }) {
  if (items.length === 0) return null;
  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-4 shadow-lg shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-neutral-500">Chez tes potes</p>
      <ul className="mt-2 divide-y divide-neutral-800">
        {items.map((item, i) => (
          <li key={i}>
            <Link
              href={`/leagues/${item.leagueId}${item.kind === "exact" ? "?tab=chat" : ""}`}
              prefetch={false}
              className="flex items-start gap-3 py-2.5 transition-opacity active:opacity-70"
            >
              <span className="text-lg leading-none" aria-hidden="true">
                {item.kind === "exact" ? "🎯" : "👋"}
              </span>
              <span className="min-w-0 flex-1 text-sm leading-snug text-neutral-300">
                <span className="font-semibold text-neutral-50">{item.username}</span> {item.text}
                <span className="mt-0.5 block text-[11px] text-neutral-600">{relativeTime(item.at, now)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
