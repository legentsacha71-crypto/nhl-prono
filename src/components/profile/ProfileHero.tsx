"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { Camera, ChevronDown } from "lucide-react";
import { updateFavoriteTeam, uploadAvatar } from "@/app/profil/actions";
import TeamSheet from "@/components/profile/TeamSheet";
import { Ice } from "@/components/relief/Arena";
import Crest from "@/components/relief/Crest";
import { BigNumber } from "@/components/relief/Digits";
import Puck from "@/components/relief/Puck";
import Ring from "@/components/relief/Ring";
import { fitText } from "@/lib/fitText";
import { formatPoints } from "@/lib/formatPoints";
import { favoriteOf, NIGHT, playerLight } from "@/lib/light";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { getRingForPoints } from "@/lib/profileRings";
import { resizeAvatar } from "@/lib/resizeAvatar";
import { teamShortName } from "@/lib/teamNames";

const OFFLINE = { error: "Pas de réseau, réessaie." };

// En haut de mon profil, sous la lumière de mon équipe : ma photo dans son
// anneau, mon équipe préférée et mon total. Toucher la photo la change.
export default function ProfileHero({
  name,
  avatarUrl,
  favorite: savedFavorite,
  points,
  place,
}: {
  name: string;
  avatarUrl: string | null;
  favorite: string | null;
  points: number;
  // « 7e sur 228 joueurs ».
  place: string;
}) {
  // L'équipe choisie éclaire la page tout de suite, avant d'être enregistrée.
  const [favorite, setFavorite] = useState(savedFavorite);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [sending, startSending] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const team = favoriteOf(favorite);
  const light = playerLight(favorite);

  function choose(next: string | null) {
    setChoosing(false);
    if (next === favorite) return;
    const before = favorite;
    void hapticTap();
    setFavorite(next);
    setError(null);
    startSaving(async () => {
      const result = await updateFavoriteTeam(next).catch(() => OFFLINE);
      if (!result.error) return;
      setFavorite(before);
      setError(result.error);
    });
  }

  function sendPhoto(e: ChangeEvent<HTMLInputElement>) {
    const photo = e.target.files?.[0];
    if (!photo) return;
    setError(null);
    startSending(async () => {
      const result = await upload(photo);
      // Rechoisir la même photo doit marcher aussi.
      if (file.current) file.current.value = "";
      if (result.error) setError(result.error);
      else void hapticSuccess();
    });
  }

  return (
    <>
      <section aria-label="Mon profil" className="relative isolate h-[306px]">
        <span aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <span
            className="absolute inset-0"
            style={{
              background: [
                `radial-gradient(44% 40% at 100% 34%, ${light[0]} 0%, ${light[1]} 60%, transparent 100%)`,
                "linear-gradient(90deg, rgba(7,8,10,0.54) 0%, rgba(7,8,10,0.54) 46%, rgba(7,8,10,0.36) 78%, transparent 100%)",
                `linear-gradient(180deg, ${light[1]} 0%, ${light[2]} 56%, ${NIGHT} 100%)`,
              ].join(", "),
            }}
          />
          {team && (
            <Crest
              abbrev={team.abbrev}
              side="away"
              size={250}
              className="absolute -right-[122px] -top-[22px] opacity-50"
              style={{
                filter: "drop-shadow(0 16px 18px rgba(0,0,0,0.4))",
                WebkitMaskImage: "linear-gradient(90deg, transparent 16%, #000 66%)",
                maskImage: "linear-gradient(90deg, transparent 16%, #000 66%)",
              }}
            />
          )}
          <span className="mist absolute inset-x-0 bottom-[18%] top-0" />
          <Ice style={{ left: -60, right: -60, top: 186, height: 150, opacity: 0.6 }} />
          <span
            className="absolute inset-x-0 bottom-0 h-[120px]"
            style={{ background: `linear-gradient(180deg, transparent, ${NIGHT})` }}
          />
        </span>

        <label
          className={`absolute left-4 top-5 cursor-pointer rounded-full has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
            sending ? "pointer-events-none opacity-60" : ""
          }`}
        >
          <Ring tier={getRingForPoints(points)} size={112}>
            <Puck name={name} avatarUrl={avatarUrl} favorite={favorite} size={88} eager />
          </Ring>
          <span
            aria-hidden="true"
            className="relief absolute bottom-0.5 right-0.5 grid h-9 w-9 place-items-center rounded-full"
            style={{ background: "linear-gradient(180deg, #363a43, #1b1d23)" }}
          >
            <Camera size={18} strokeWidth={2.2} />
          </span>
          <span className="sr-only">{sending ? "Envoi de la photo…" : "Changer ma photo"}</span>
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={sending}
            onChange={sendPhoto}
            className="sr-only"
          />
        </label>

        <div className="absolute left-[142px] right-3 top-8">
          <h1
            className="font-poster truncate leading-[31px]"
            style={fitText(name, 206, 25)}
          >
            {name}
          </h1>
          <p className="mb-2 mt-px text-[17px] font-semibold leading-[22px]">{place}</p>
          <button
            type="button"
            onClick={() => setChoosing(true)}
            aria-label={
              team
                ? `Équipe préférée\u00a0: ${teamShortName(team.league, team.abbrev)}. Changer`
                : "Choisir mon équipe préférée"
            }
            className="tap flex h-11 max-w-full items-center gap-2 rounded-[15px] pl-[15px] pr-3 text-[15px] font-semibold"
            style={{
              background: "rgba(7,8,10,0.62)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.26), 0 2px 0 rgba(0,0,0,0.5)",
              opacity: saving ? 0.7 : 1,
            }}
          >
            <span className="truncate">{team ? teamShortName(team.league, team.abbrev) : "Choisir mon équipe"}</span>
            <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" className="flex-none" />
          </button>
        </div>

        <p className="absolute inset-x-0 top-[148px] text-center">
          <BigNumber
            value={points}
            size={points > 99999 ? 68 : 82}
            overlap={0.24}
            stagger
            className="justify-center"
          />
          <span className="sr-only">{formatPoints(points)} </span>
          <span className="absolute inset-x-0 top-[102px] text-[17px] font-semibold leading-[22px]">
            {points > 1 ? "points" : "point"} cette saison
          </span>
        </p>
      </section>
      {error && (
        <p role="alert" className="mx-4 mb-3 text-center text-base leading-[21px] text-alert">
          {error}
        </p>
      )}
      {choosing && <TeamSheet current={favorite} onChoose={choose} onClose={() => setChoosing(false)} />}
    </>
  );
}

// La photo est réduite avant l'envoi : une photo de téléphone dépasse souvent
// la limite de 3 Mo, et certains formats (HEIC…) seraient refusés.
async function upload(photo: File): Promise<{ error?: string }> {
  let small: File;
  try {
    small = await resizeAvatar(photo);
  } catch {
    return { error: "Cette photo est illisible, essaie avec une autre." };
  }
  const data = new FormData();
  data.set("avatar", small);
  return uploadAvatar(data).catch(() => OFFLINE);
}
