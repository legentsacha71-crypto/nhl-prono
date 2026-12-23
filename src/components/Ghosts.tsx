import type { CSSProperties, ReactNode } from "react";

// Emplacements réservés pendant un chargement : mêmes hauteurs que la vraie
// page, pour que rien ne saute quand elle arrive. Fichier à part, sans rien
// d'interactif : NavigationOverlay le charge sur toutes les pages.

function Ghost({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`ghost block ${className}`} style={style} />;
}

function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Chargement…</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

function TitleGhost() {
  return (
    <div className="flex h-14 items-center px-4">
      <Ghost className="h-6 w-40 rounded-lg" />
    </div>
  );
}

function SwitchGhost() {
  return <Ghost className="mx-3 mb-1.5 h-[50px] rounded-[15px]" />;
}

// Lignes de matchs (78 px), sous un intertitre.
export function RowsGhost({ rows = 6 }: { rows?: number }) {
  return (
    <div className="px-3">
      <Ghost className="mx-1 mb-2.5 mt-3 h-4 w-28 rounded" />
      {Array.from({ length: rows }, (_, i) => (
        <Ghost key={i} className="mb-2.5 h-[78px] rounded-[18px]" style={{ animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
  );
}

// L'affiche en vedette de l'accueil et ses deux voisines.
export function StageGhost() {
  return (
    <Loading>
      <div className="flex h-[58px] items-center px-4">
        <Ghost className="h-6 w-44 rounded-lg" />
      </div>
      <div className="posters">
        <div className="posters-stage">
          {[-1, 1, 0].map((d) => (
            <Ghost
              key={d}
              className="absolute left-[calc(50%-136px)] top-0 h-[392px] w-[272px] rounded-[26px]"
              style={{
                transform: `translateX(${d * 212}px) translateZ(${Math.abs(d) * -120}px) rotateY(${d * -34}deg)`,
                filter: d ? "brightness(0.6)" : undefined,
              }}
            />
          ))}
        </div>
      </div>
      <div className="px-4 pt-3.5">
        <Ghost className="h-[58px] rounded-2xl" />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-3.5 px-4">
        {[0, 1, 2].map((i) => (
          <FactGhost key={i} />
        ))}
      </div>
    </Loading>
  );
}

export function FactGhost() {
  return (
    <span aria-hidden="true" className="block">
      <Ghost className="mt-0.5 h-3.5 w-16 rounded" />
      <Ghost className="mt-2 h-6 w-14 rounded-lg" />
      <Ghost className="mt-2 h-3.5 w-20 rounded" />
    </span>
  );
}

function MatchesGhost() {
  return (
    <Loading>
      <TitleGhost />
      <SwitchGhost />
      <RowsGhost />
    </Loading>
  );
}

// Lignes de joueurs (50 px), sous les titres de colonnes.
function PlayersGhost({ rows }: { rows: number }) {
  return (
    <div className="px-4">
      <ColumnsGhost />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-[50px] items-center gap-2">
          <Ghost className="h-3.5 w-5 rounded" />
          <Ghost className="ml-1 h-[34px] w-[34px] rounded-full" />
          <Ghost className="h-4 w-28 rounded" />
          <Ghost className="ml-auto h-4 w-9 rounded" />
          <Ghost className="ml-3 h-4 w-14 rounded" />
        </div>
      ))}
    </div>
  );
}

function ColumnsGhost() {
  return (
    <div className="flex h-11 items-center justify-between">
      <Ghost className="h-3.5 w-12 rounded" />
      <Ghost className="h-3.5 w-28 rounded" />
    </div>
  );
}

// Les trois piles de palets du podium, en pixels de sa scène de 375 px.
const PODIUM = [
  { left: 18, width: 108, top: 100, height: 91 },
  { left: 133, width: 110, top: 69, height: 122 },
  { left: 249, width: 106, top: 134, height: 57 },
];

function RankingGhost() {
  return (
    <Loading>
      <TitleGhost />
      <SwitchGhost />
      <div className="relative left-[calc(50%-187.5px)] mt-2 h-[248px] w-[375px]">
        {PODIUM.map(({ left, width, top, height }, i) => (
          <span key={i}>
            <Ghost className="absolute rounded-2xl" style={{ left, width, top, height }} />
            <Ghost className="absolute top-[207px] h-3.5 w-16 rounded" style={{ left: left + width / 2 - 32 }} />
            <Ghost className="absolute top-[227px] h-4 w-20 rounded" style={{ left: left + width / 2 - 40 }} />
          </span>
        ))}
      </div>
      <PlayersGhost rows={7} />
    </Loading>
  );
}

function LeaguesGhost() {
  return (
    <Loading>
      <TitleGhost />
      {[0, 1].map((i) => (
        <Ghost key={i} className="mx-3 mb-3.5 h-[226px] rounded-[26px]" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </Loading>
  );
}

// Une ligue : ma place, puis la course.
function RaceGhost() {
  return (
    <Loading>
      <div className="flex h-14 items-center pl-[46px]">
        <Ghost className="h-6 w-36 rounded-lg" />
      </div>
      <SwitchGhost />
      <div className="relative mt-2 h-[134px]">
        <Ghost className="absolute left-6 top-3 h-[92px] w-16 rounded-2xl" />
        <Ghost className="absolute left-[134px] top-7 h-[22px] w-36 rounded-lg" />
        <Ghost className="absolute left-[134px] top-[59px] h-4 w-24 rounded" />
        <Ghost className="absolute left-[134px] top-[85px] h-3.5 w-44 rounded" />
      </div>
      <div className="px-4">
        <ColumnsGhost />
        {[92, 58, 34, 22].map((width, i) => (
          <div key={i} className="h-[78px] pt-2">
            <div className="flex justify-between">
              <Ghost className="h-4 w-28 rounded" />
              <Ghost className="h-4 w-14 rounded" />
            </div>
            <Ghost className="mt-2.5 h-[34px] rounded-full" style={{ width: `${width}%`, animationDelay: `${i * 90}ms` }} />
          </div>
        ))}
      </div>
    </Loading>
  );
}

// Un joueur : le face-à-face.
function DuelGhost() {
  return (
    <Loading>
      <div className="flex h-14 items-center pl-[46px]">
        <Ghost className="h-4 w-20 rounded" />
      </div>
      <div className="flex h-[254px] text-center">
        {[0, 1].map((i) => (
          <div key={i} className="w-1/2">
            <Ghost className="mx-auto h-[146px] w-[146px] rounded-full" />
            <Ghost className="mx-auto mt-3 h-4 w-28 rounded" />
            <Ghost className="mx-auto mt-2 h-3.5 w-16 rounded" />
            <Ghost className="mx-auto mt-[22px] h-8 w-32 rounded-lg" />
          </div>
        ))}
      </div>
      <Ghost className="mx-auto mt-8 h-4 w-56 rounded" />
      <div className="mx-4 mt-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex h-[50px] items-center justify-between">
            <Ghost className="h-4 w-14 rounded" />
            <Ghost className="h-4 w-24 rounded" />
            <Ghost className="h-4 w-14 rounded" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

function ProfileGhost() {
  return (
    <Loading>
      <div className="relative h-[306px]">
        <Ghost className="absolute left-4 top-5 h-28 w-28 rounded-full" />
        <Ghost className="absolute left-[142px] top-9 h-6 w-40 rounded-lg" />
        <Ghost className="absolute left-[142px] top-[68px] h-4 w-32 rounded" />
        <Ghost className="absolute left-[142px] top-[94px] h-11 w-28 rounded-2xl" />
        <Ghost className="absolute inset-x-6 top-[160px] h-16 rounded-2xl" />
        <Ghost className="absolute left-[calc(50%-64px)] top-[253px] h-4 w-32 rounded" />
      </div>
      <div className="grid grid-cols-3 gap-3.5 px-4 pt-2.5">
        {[0, 1, 2].map((i) => (
          <span key={i}>
            <Ghost className="mt-1.5 h-6 w-14 rounded-lg" />
            <Ghost className="mt-2.5 h-3.5 w-20 rounded" />
            <Ghost className="mt-1.5 h-3.5 w-16 rounded" />
          </span>
        ))}
      </div>
      <Ghost className="mx-4 mt-9 h-6 w-48 rounded-lg" />
      <div className="mx-4 mt-4 flex items-center gap-4">
        <Ghost className="h-[104px] w-[104px] flex-none rounded-full" />
        <span className="w-full">
          <Ghost className="h-5 w-24 rounded" />
          <Ghost className="mt-2.5 h-4 w-36 rounded" />
          <Ghost className="mt-4 h-8 rounded-full" />
        </span>
      </div>
    </Loading>
  );
}

// Toute autre page : un titre et des lignes.
function PageGhost() {
  return (
    <Loading>
      <TitleGhost />
      <div className="px-4 pt-2">
        {Array.from({ length: 9 }, (_, i) => (
          <Ghost key={i} className="mb-3 h-11 rounded-2xl" style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    </Loading>
  );
}

// L'emplacement réservé d'une page, d'après son adresse.
export default function GhostOf({ path }: { path: string }) {
  if (path === "/") return <StageGhost />;
  if (path === "/matches") return <MatchesGhost />;
  if (path === "/ranking") return <RankingGhost />;
  if (path === "/leagues") return <LeaguesGhost />;
  if (/^\/leagues\/[^/]+$/.test(path)) return <RaceGhost />;
  if (path === "/profil") return <ProfileGhost />;
  if (path.startsWith("/profil/")) return <DuelGhost />;
  return <PageGhost />;
}
