"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Bell,
  LogOut,
  BookOpen,
  ChevronRight,
  Menu,
  PencilLine,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { RulesList } from "@/components/RulesCard";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import { fitText } from "@/lib/fitText";

type Section = "rules" | "username" | "delete";

type HomeMenuProps = {
  username: string;
  updateUsername: (formData: FormData) => Promise<{ error?: string }>;
  deleteAccount: () => Promise<void>;
  signout: () => Promise<void>;
};

const noopSubscribe = () => () => {};

const ROW = "flex min-h-14 w-full items-center gap-3.5 px-4 text-left text-[17px] font-semibold active:bg-white/5";

function MenuSection({
  id,
  icon: Icon,
  title,
  open,
  onToggle,
  danger = false,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  open: boolean;
  onToggle: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={`${ROW} ${danger ? "text-alert" : ""}`}
      >
        <Icon size={21} strokeWidth={2.1} aria-hidden="true" className="shrink-0" />
        <span className="flex-1">{title}</span>
        <ChevronRight
          size={19}
          aria-hidden="true"
          className={`shrink-0 text-mute transition-transform duration-200 ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && (
        <div id={id} className="px-4 pb-6 pt-1">
          {children}
        </div>
      )}
    </div>
  );
}

function UsernameForm({
  username,
  updateUsername,
}: Pick<HomeMenuProps, "username" | "updateUsername">) {
  const [value, setValue] = useState(username);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const trimmed = value.trim();
  const unchanged = trimmed === username;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.set("username", trimmed);
        startTransition(async () => {
          try {
            const { error } = await updateUsername(formData);
            setMessage(
              error
                ? { ok: false, text: error }
                : { ok: true, text: "C’est fait, ton pseudo a changé." },
            );
          } catch {
            setMessage({ ok: false, text: "Pas de réseau, réessaie." });
          }
        });
      }}
      className="space-y-3"
    >
      <label htmlFor="menu-username" className="block text-base text-soft">
        De 3 à 20 caractères
      </label>
      <div className="flex items-center gap-2">
        <input
          id="menu-username"
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setMessage(null);
          }}
          minLength={3}
          maxLength={20}
          autoComplete="off"
          autoCapitalize="off"
          className="field min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={isPending || unchanged || trimmed.length < 3}
          className="btn-soft tap min-h-[50px] flex-none disabled:opacity-50"
        >
          {isPending ? "…" : "OK"}
        </button>
      </div>
      {message && (
        <p
          role="status"
          className={`text-base ${message.ok ? "text-ink" : "text-alert"}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}

// Bouton « trois traits » en haut à gauche, qui ouvre un panneau
// latéral : réglages des notifications, règles du jeu, changement de
// pseudo, déconnexion, suppression du compte.
// Le panneau est rendu dans <body> (portail) : la barre du haut a un
// backdrop-blur, qui piégerait sinon un élément `fixed` à l'intérieur de la
// barre au lieu de couvrir tout l'écran.
export default function HomeMenu({
  username,
  updateUsername,
  deleteAccount,
  signout,
}: HomeMenuProps) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section | null>(null);
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const baseId = useId();

  function close() {
    setOpen(false);
    setSection(null);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (next: Section) =>
    setSection((current) => (current === next ? null : next));

  const panel = (
    <div
      className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        onClick={close}
        className={`absolute inset-0 bg-[rgba(3,4,6,0.74)] transition-opacity duration-200 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col rounded-r-[28px] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{
          background: "linear-gradient(180deg, #20232a, #121419 70%)",
          boxShadow: open ? "inset -1px 0 0 rgba(255,255,255,0.12), 24px 0 50px rgba(0,0,0,0.6)" : "none",
        }}
      >
        <div className="flex items-center gap-3 px-4 pb-2 pt-3">
          <p className="font-poster min-w-0 flex-1 truncate leading-8" style={fitText(username, 236, 23)}>
            {username}
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Fermer le menu"
            className="-mr-2 grid h-11 w-11 shrink-0 place-items-center"
          >
            <X size={24} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <Link
            href="/notifications/reglages"
            onClick={close}
            className={ROW}
          >
            <Bell size={21} strokeWidth={2.1} aria-hidden="true" className="shrink-0" />
            <span className="flex-1">Réglages des notifications</span>
            <ChevronRight size={19} aria-hidden="true" className="shrink-0 text-mute" />
          </Link>

          <MenuSection
            id={`${baseId}-rules`}
            icon={BookOpen}
            title="Règles du jeu"
            open={section === "rules"}
            onToggle={() => toggle("rules")}
          >
            <RulesList />
          </MenuSection>

          <MenuSection
            id={`${baseId}-username`}
            icon={PencilLine}
            title="Changer mon pseudo"
            open={section === "username"}
            onToggle={() => toggle("username")}
          >
            <UsernameForm username={username} updateUsername={updateUsername} />
          </MenuSection>

          <form action={signout}>
            <button type="submit" className={ROW}>
              <LogOut size={21} strokeWidth={2.1} aria-hidden="true" className="shrink-0" />
              <span className="flex-1">Se déconnecter</span>
            </button>
          </form>

          <MenuSection
            id={`${baseId}-delete`}
            icon={Trash2}
            title="Supprimer mon compte"
            open={section === "delete"}
            onToggle={() => toggle("delete")}
            danger
          >
            <DeleteAccountForm
              deleteAccount={deleteAccount}
              startExpanded
              onCancel={() => setSection(null)}
            />
          </MenuSection>
        </div>
        <div className="flex gap-7 border-t border-line px-4 text-base text-mute">
          <Link href="/assistance" onClick={close} className="-mx-2 flex min-h-[52px] items-center px-2">
            Aide
          </Link>
          <Link href="/confidentialite" onClick={close} className="-mx-2 flex min-h-[52px] items-center px-2">
            Confidentialité
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="grid h-11 w-11 place-items-center text-[#d5dae0]"
      >
        <Menu size={22} aria-hidden="true" />
      </button>
      {isClient && createPortal(panel, document.body)}
    </>
  );
}
