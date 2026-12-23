import Link from "next/link";
import Puck from "@/components/relief/Puck";
import type { Activity } from "@/lib/home";
import { relativeTime } from "@/lib/notificationFeed";
import { Target } from "lucide-react";

// Chez mes potes, ces deux derniers jours : scores exacts trouvés et nouveaux
// venus dans mes ligues.
export default function FriendsActivity({ items, now }: { items: Activity[]; now: Date }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-10 px-4">
      <h2 className="font-poster text-[21px] leading-[26px]">Chez tes potes</h2>
      <ul className="mt-2">
        {items.map((item, i) => (
          <li key={i} className={i > 0 ? "border-t border-line" : ""}>
            <Link
              href={`/leagues/${item.leagueId}${item.kind === "exact" ? "/chat" : ""}`}
              prefetch={false}
              className="flex min-h-[62px] items-center gap-3 py-2"
            >
              <Puck name={item.username} avatarUrl={item.avatarUrl} favorite={item.favorite} size={42} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold leading-[21px]">{item.username}</span>
                <span className="block truncate text-[15px] leading-[19px] text-mute">{item.text}</span>
              </span>
              <span className="flex-none text-right">
                {item.points !== null && (
                  <span className="font-title flex items-center justify-end gap-1 text-[17px] leading-[21px] text-gold">
                    <Target size={16} strokeWidth={2.3} aria-label="Score exact" />+{item.points}
                  </span>
                )}
                <span className="block text-sm leading-[19px] text-mute">{relativeTime(item.at, now)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
