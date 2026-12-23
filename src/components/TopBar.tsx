import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, MessageCircle, UserPlus } from "lucide-react";
import { getCurrentUsername, getPendingFriendRequestCount, getUnreadCount } from "@/lib/unreadCount";
import HomeMenu from "@/components/HomeMenu";
import { deleteAccount, updateUsername } from "@/app/profil/actions";
import { signout } from "@/app/login/actions";
import Logo from "@/components/Logo";

// Une icône de la barre : 22 px à l'œil, 44 px au doigt.
function BarLink({ href, label, count = 0, children }: { href: string; label: string; count?: number; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="relative grid h-11 w-11 place-items-center text-[#d5dae0]"
    >
      {children}
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-[5px] top-[5px] grid h-[17px] min-w-[17px] place-items-center rounded-full bg-red-600 px-1 text-xs font-semibold leading-none text-white"
        >
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}

// Le menu (trois barres, à gauche du logo) est présent sur toutes les pages
// dès que le joueur est connecté.
export default async function TopBar() {
  const [unreadCount, friendRequestCount, username] = await Promise.all([
    getUnreadCount(),
    getPendingFriendRequestCount(),
    getCurrentUsername(),
  ]);

  return (
    <header className="font-bar fixed inset-x-0 top-0 z-50 border-b border-line bg-night/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-[52px] max-w-md items-center px-1">
        {username && (
          <HomeMenu
            username={username}
            updateUsername={updateUsername}
            deleteAccount={deleteAccount}
            signout={signout}
          />
        )}
        <Link href="/" aria-label="La Nuit Hockey, accueil" className={`flex h-11 items-center ${username ? "ml-1" : "ml-3"}`}>
          <Logo size="sm" />
        </Link>
        <div className="ml-auto flex">
          <BarLink href="/amis" label="Mes amis" count={friendRequestCount}>
            <UserPlus size={22} aria-hidden="true" />
          </BarLink>
          <BarLink href="/chat" label="Chat">
            <MessageCircle size={22} aria-hidden="true" />
          </BarLink>
          <BarLink href="/notifications" label="Notifications" count={unreadCount}>
            <Bell size={22} aria-hidden="true" />
          </BarLink>
        </div>
      </div>
    </header>
  );
}
