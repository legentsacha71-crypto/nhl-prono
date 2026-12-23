"use client";

import { useEffect, useState } from "react";
import { Bell, Link2, LogIn } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import PerkList from "@/components/PerkList";
import { outdatedAppPlatform, STORE_URL, type StorePlatform } from "@/lib/appUpdate";

// À l'ouverture d'une ancienne version de l'appli (iPhone 1.0, Android 1.2
// et avant) : fenêtre « Nouvelle version disponible » qui envoie sur l'App
// Store / Google Play. « Plus tard » la cache jusqu'au prochain lancement.

const DISMISSED_KEY = "lnh-update-later";

const PERKS: Record<StorePlatform, { icon: typeof Bell; text: string }[]> = {
  ios: [
    { icon: Bell, text: "Les notifications\u00a0: rappel avant tes matchs, alerte score exact" },
    { icon: LogIn, text: "Connexion en un geste avec Apple ou Google" },
    { icon: Link2, text: "Les liens d’invitation qui t’ajoutent direct à la ligue" },
  ],
  android: [
    { icon: LogIn, text: "Connexion en un geste avec ton compte Google" },
    { icon: Link2, text: "Les liens d’invitation qui t’ajoutent direct à la ligue" },
    { icon: Bell, text: "Les notifications ouvrent la bonne page" },
  ],
};

function dismissedThisLaunch(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export default function AppUpdatePrompt() {
  const [platform, setPlatform] = useState<StorePlatform | null>(null);

  useEffect(() => {
    const outdated = outdatedAppPlatform();
    if (!outdated || dismissedThisLaunch()) return;
    const timer = setTimeout(() => setPlatform(outdated), 600);
    return () => clearTimeout(timer);
  }, []);

  if (!platform) return null;

  function later() {
    try {
      sessionStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Stockage indisponible : la fenêtre se fermera quand même.
    }
    setPlatform(null);
  }

  return (
    <BottomSheet title="Nouvelle version disponible">
      <p className="text-[17px] leading-[23px] text-soft">Mets à jour La Nuit Hockey pour avoir&nbsp;:</p>
      <PerkList perks={PERKS[platform]} />
      <a href={STORE_URL[platform]} className="btn-main tap mt-7">
        {platform === "ios" ? "Mettre à jour sur l’App Store" : "Mettre à jour sur Google Play"}
      </a>
      <button type="button" onClick={later} className="mt-2 h-12 w-full text-base font-semibold text-soft">
        Plus tard
      </button>
    </BottomSheet>
  );
}
