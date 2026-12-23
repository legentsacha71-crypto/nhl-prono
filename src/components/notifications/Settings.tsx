"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { BellOff, BellRing, Check, Smartphone } from "lucide-react";
import { PushNotifications } from "@capacitor/push-notifications";
import { updateNotifPrefs } from "@/app/notifications/actions";
import { outdatedAppPlatform } from "@/lib/appUpdate";
import { hapticTap } from "@/lib/native";
import { PUSH_CATEGORIES, pushAllowed, type NotifPrefs, type PushCategory } from "@/lib/notifPrefs";
import { PUSH_SETTINGS_PATH, pushPlatform, requestPushPermission, type PushPlatform } from "@/lib/pushDevice";

// Réglages des notifications : l'état du téléphone (avec de quoi les
// activer), puis un interrupteur par sorte de notification.

export type DeviceState =
  | { kind: "web" | "outdated" | "granted" }
  | { kind: "prompt" | "denied"; platform: PushPlatform };

const DEVICE = {
  web: { icon: Smartphone, text: "Les notifications arrivent dans l’appli, sur iPhone et Android." },
  outdated: { icon: Smartphone, text: "Mets l’appli à jour pour recevoir les notifications ici." },
  granted: { icon: Check, text: "Activées sur ce téléphone." },
  prompt: { icon: BellRing, text: "Pas encore activées sur ce téléphone." },
  denied: { icon: BellOff, text: "Coupées dans ton téléphone." },
} as const;

export function DeviceCard({
  state,
  busy = false,
  onEnable,
}: {
  state: DeviceState;
  busy?: boolean;
  onEnable?: () => void;
}) {
  const { icon: Icon, text } = DEVICE[state.kind];
  return (
    <div className="relief mx-3 rounded-[20px] bg-[#14161c] p-4">
      <div className="flex items-center gap-3.5">
        <span
          className="relief grid h-11 w-11 flex-none place-items-center rounded-[14px]"
          style={{ background: "linear-gradient(180deg, #343842, #17191e)" }}
        >
          <Icon size={21} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <p className="text-[17px] leading-[22px]">
          {text}
          {state.kind === "denied" && (
            <span className="mt-0.5 block text-[15px] leading-[19px] text-mute">
              {PUSH_SETTINGS_PATH[state.platform]}
            </span>
          )}
        </p>
      </div>
      {state.kind === "prompt" && (
        <button type="button" disabled={busy} onClick={onEnable} className="btn-main tap mt-4 disabled:opacity-60">
          Activer les notifications
        </button>
      )}
      {state.kind === "denied" && state.platform === "ios" && (
        <a href="app-settings:" className="btn-main tap mt-4">
          Ouvrir les Réglages
        </a>
      )}
    </div>
  );
}

function Device({ userId }: { userId: string }) {
  const [state, setState] = useState<DeviceState | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (outdatedAppPlatform()) return setState({ kind: "outdated" });
    const platform = pushPlatform();
    if (!platform) return setState({ kind: "web" });
    const { receive } = await PushNotifications.checkPermissions();
    setState(
      receive === "granted" ? { kind: "granted" } : { kind: receive === "denied" ? "denied" : "prompt", platform },
    );
  }, []);

  // À l'ouverture, et au retour des réglages du téléphone.
  useEffect(() => {
    const run = () => void refresh().catch(() => setState({ kind: "web" }));
    run();
    document.addEventListener("visibilitychange", run);
    return () => document.removeEventListener("visibilitychange", run);
  }, [refresh]);

  // Sa place est gardée, pour que les interrupteurs ne sautent pas.
  if (!state) return <div className="h-[76px]" />;
  return (
    <DeviceCard
      state={state}
      busy={busy}
      onEnable={async () => {
        if (state.kind !== "prompt") return;
        setBusy(true);
        await requestPushPermission(state.platform, userId);
        setBusy(false);
        void refresh();
      }}
    />
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className="well relative block h-8 w-[54px] flex-none rounded-full">
      <span
        className={`absolute inset-0 rounded-full transition-opacity duration-200 ${on ? "" : "opacity-0"}`}
        style={{
          background: "linear-gradient(180deg, oklch(58% 0.16 238), oklch(68.5% 0.169 237.3))",
          boxShadow: "inset 0 2px 4px rgba(0,0,0,0.35)",
        }}
      />
      <span
        className={`absolute left-[3px] top-[3px] h-[26px] w-[26px] rounded-full transition-transform duration-200 ${on ? "translate-x-[22px]" : ""}`}
        style={{
          background: "linear-gradient(180deg, #ffffff, #cfd4dc)",
          boxShadow: "0 2px 5px rgba(0,0,0,0.5), inset 0 1px 0 #fff",
        }}
      />
    </span>
  );
}

export default function Settings({ userId, initialPrefs }: { userId: string; initialPrefs: NotifPrefs }) {
  const [prefs, setPrefs] = useState(initialPrefs);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(category: PushCategory) {
    const previous = prefs;
    const next = { ...prefs, [category]: !pushAllowed(prefs, category) };
    setPrefs(next);
    setError(null);
    void hapticTap();
    startTransition(async () => {
      const result = await updateNotifPrefs(next).catch(() => ({ error: "Pas de réseau, réglage non enregistré." }));
      if (result.error) {
        setPrefs(previous);
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Device userId={userId} />
      <ul className="mt-4 px-4">
        {PUSH_CATEGORIES.map((c, i) => {
          const on = pushAllowed(prefs, c.id);
          return (
            <li key={c.id} className={i > 0 ? "border-t border-line" : ""}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(c.id)}
                className="flex min-h-[76px] w-full items-center gap-4 py-3 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold leading-[22px]">{c.label}</span>
                  <span className="mt-0.5 block text-[15px] leading-[19px] text-mute">{c.description}</span>
                </span>
                <Switch on={on} />
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mx-4 mt-3 text-base text-alert">
          {error}
        </p>
      )}
      <p className="mx-4 mt-3 text-[15px] leading-5 text-mute">Dans l’appli, la cloche te montre toujours tout.</p>
    </>
  );
}
