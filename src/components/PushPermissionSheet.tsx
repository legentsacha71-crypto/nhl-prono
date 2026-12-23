"use client";

import { Clock, MessageCircle, Target } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import PerkList from "@/components/PerkList";
import { PUSH_SETTINGS_PATH, type PushPlatform } from "@/lib/pushDevice";

// Fenêtre affichée à l'ouverture de l'appli pour proposer les notifications,
// avant la demande officielle d'iOS / Android (qui ne s'affiche qu'une fois :
// on explique d'abord à quoi elles servent). Le joueur doit choisir.
//
// - "soft" : jamais demandé → « Oui, activer » lance la demande du téléphone.
// - "settings" : déjà refusé dans le téléphone → on explique où les rallumer
//   (sur iPhone, le bouton ouvre directement les Réglages de l'appli).

export type PushAsk = "soft" | "settings";

const PERKS = [
  { icon: Clock, text: "Un rappel avant tes matchs, pour ne jamais oublier un prono" },
  { icon: Target, text: "Une alerte quand tu trouves le score exact" },
  { icon: MessageCircle, text: "Les nouveaux messages de tes ligues" },
];

export default function PushPermissionSheet({
  ask,
  platform,
  onAccept,
  onDecline,
}: {
  ask: PushAsk;
  platform: PushPlatform;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const off = ask === "settings";
  const canOpenSettings = platform === "ios";

  return (
    <BottomSheet title={off ? "Tes notifications sont coupées" : "Active les notifications"}>
      <p className="text-[17px] leading-[23px] text-soft">
        {off ? "Tu rates les rappels et les alertes de la soirée\u00a0:" : "Pour ne rien rater de la soirée\u00a0:"}
      </p>
      <PerkList perks={PERKS} />
      {off && (
        <p className="mt-5 text-base leading-[21px] text-mute">
          Pour les rallumer&nbsp;: <span className="font-semibold text-ink">{PUSH_SETTINGS_PATH[platform]}</span>
        </p>
      )}
      {(!off || canOpenSettings) && (
        <button type="button" onClick={onAccept} className="btn-main tap mt-7">
          {off ? "Ouvrir les Réglages" : "Oui, activer les notifications"}
        </button>
      )}
      <button
        type="button"
        onClick={onDecline}
        className={off && !canOpenSettings ? "btn-soft tap mt-7 w-full" : "mt-2 h-12 w-full text-base font-semibold text-soft"}
      >
        {off && !canOpenSettings ? "Compris" : "Non merci"}
      </button>
      {!off && (
        <p className="mt-1 text-center text-sm leading-[19px] text-mute">
          Tu pourras changer d’avis à tout moment dans les réglages du téléphone.
        </p>
      )}
    </BottomSheet>
  );
}
