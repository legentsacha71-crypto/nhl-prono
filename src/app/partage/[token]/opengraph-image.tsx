import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { formatPoints } from "@/lib/formatPoints";
import { fitText } from "@/lib/fitText";
import { crestSrc, digitSrc, matchLight, NIGHT, type Light } from "@/lib/light";
import { dayTitle, type League } from "@/lib/matchDayTypes";
import { ofPlayer, plural } from "@/lib/matchView";
import { outcomeOf } from "@/lib/odds";
import { shareFonts } from "@/lib/ogFonts";
import { readShare, type SharePayload, type ShareRow } from "@/lib/shareToken";

// Image d'un partage de pronos (aperçu du lien dans WhatsApp, iMessage…, et
// image envoyée telle quelle quand le téléphone sait partager un fichier).
// Un prono : l'affiche du match, comme dans l'appli. Un soir : toutes ses
// affiches en petit. Le moteur d'image ne connaît que flexbox et les
// positions fixes, et ne lit pas le WebP.

export const alt = "Mes pronos sur La Nuit Hockey";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#f6f7f9";
const SOFT = "#c9ced6";
const GOLD = "#ffc94a";
const SKY = "#38bdf8";
const EDGE = 48;

const KICKOFF = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

// ---------- images en relief, converties en PNG à la taille affichée

const pictures = new Map<string, Promise<string | null>>();

function picture(src: string | null, px: number, dim = false): Promise<string | null> {
  if (!src) return Promise.resolve(null);
  const key = `${src}@${px}${dim ? "-" : ""}`;
  let promise = pictures.get(key);
  if (!promise) {
    let image = sharp(join(process.cwd(), "public", src)).resize(px, px);
    // Éteint, comme l'équipe qui perd dans l'appli.
    if (dim) image = image.modulate({ brightness: 0.42, saturation: 0.6 });
    promise = image
      .png()
      .toBuffer()
      .then((data) => `data:image/png;base64,${data.toString("base64")}`)
      .catch(() => null);
    pictures.set(key, promise);
  }
  return promise;
}

type Side = "home" | "away";

async function rowPictures(row: ShareRow, px: number) {
  const outcome = outcomeOf(row.hs, row.as);
  const [home, away] = await Promise.all([
    picture(crestSrc(row.h, "home"), px, outcome === "away"),
    picture(crestSrc(row.a, "away"), px, outcome === "home"),
  ]);
  return { home, away };
}

// ---------- lumière

const alpha = (hex: string, a: number) =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${a})`;

// La même coupe en biais que dans l'appli. En pixels : le moteur d'image
// calcule mal les pourcentages.
const HALF: Record<Side, string> = {
  home: "polygon(0px 0px, 657px 0px, 537px 630px, 0px 630px)",
  away: "polygon(663px 0px, 1200px 0px, 1200px 630px, 543px 630px)",
};

function Half({ light, side, on }: { light: Light; side: Side; on: boolean }) {
  const [halo, full, deep, night] = light;
  const x = side === "home" ? 19 : 81;
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        left: 0,
        top: 0,
        width: size.width,
        height: size.height,
        clipPath: HALF[side],
        backgroundImage: on
          ? `radial-gradient(38% 56% at ${x}% 40%, ${halo} 0%, ${full} 48%, ${alpha(full, 0)} 100%), linear-gradient(180deg, ${deep} 0%, ${full} 34%, ${deep} 66%, ${NIGHT} 96%)`
          : `linear-gradient(180deg, ${night} 0%, ${deep} 45%, ${NIGHT} 96%)`,
      }}
    />
  );
}

// ---------- morceaux communs

function Logo({ px }: { px: number }) {
  return (
    <div style={{ display: "flex", fontFamily: "Geist", fontSize: px, letterSpacing: "-0.03em", transform: "skewX(-9deg)" }}>
      <div style={{ display: "flex", color: INK }}>La Nuit</div>
      <div style={{ display: "flex", marginLeft: px * 0.24, color: SKY }}>Hockey</div>
    </div>
  );
}

function Target({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth={2.4}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

function Points({ row, px }: { row: ShareRow; px: number }) {
  if (row.p === null) return null;
  const exact = row.x === 1;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        fontFamily: "Barlow",
        fontSize: px,
        color: exact ? GOLD : row.p > 0 ? INK : SOFT,
      }}
    >
      {exact ? <Target px={px * 0.86} /> : null}
      <div style={{ display: "flex", marginLeft: exact ? px * 0.22 : 0 }}>
        {row.p > 0 ? `+${formatPoints(row.p)} pts` : "0 pt"}
      </div>
    </div>
  );
}

const name = (abbrev: string, src: string | null, px: number) =>
  src ? (
    <img src={src} width={px} height={px} alt="" />
  ) : (
    <div
      style={{
        display: "flex",
        width: px,
        height: px,
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Archivo",
        fontSize: px * 0.3,
      }}
    >
      {abbrev}
    </div>
  );

// ---------- un prono : l'affiche

async function Single({ share, league }: { share: SharePayload; league: League }) {
  const row = share.r[0];
  const crest = 330;
  const [lights, crests] = [matchLight(league, row.h, row.a), await rowPictures(row, crest)];
  const outcome = outcomeOf(row.hs, row.as);
  const digits = async (value: number, side: Side) => {
    const text = String(value);
    const px = text.length > 1 ? 178 : 290;
    const srcs = await Promise.all([...text].map((d) => picture(digitSrc(d, row.x ? "gold" : side), px)));
    return { srcs, px };
  };
  const [home, away] = await Promise.all([digits(row.hs, "home"), digits(row.as, "away")]);
  const score = ({ srcs, px }: typeof home, side: Side) => (
    <div
      style={{
        display: "flex",
        position: "absolute",
        top: 96,
        height: 300,
        width: 270,
        left: side === "home" ? 336 : 594,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {srcs.map((src, i) =>
        src ? <img key={i} src={src} width={px} height={px} alt="" style={{ marginLeft: i ? -px * 0.36 : 0 }} /> : null,
      )}
    </div>
  );
  const title = `Le prono ${ofPlayer(share.n)}`;
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }}>
      <Half light={lights[0]} side="home" on={outcome !== "away"} />
      <Half light={lights[1]} side="away" on={outcome !== "home"} />
      <div style={{ display: "flex", position: "absolute", left: 24, top: 84 }}>{name(row.h, crests.home, crest)}</div>
      <div style={{ display: "flex", position: "absolute", right: 24, top: 84 }}>{name(row.a, crests.away, crest)}</div>
      {score(home, "home")}
      {score(away, "away")}
      <div style={{ display: "flex", position: "absolute", left: EDGE, top: 34 }}>
        <Logo px={40} />
      </div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: EDGE,
          right: EDGE,
          bottom: 42,
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontFamily: "Archivo",
              letterSpacing: "-0.02em",
              fontSize: fitText(title, 780, 58, 1).fontSize,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", marginTop: 4, fontFamily: "Barlow", fontSize: 34, color: SOFT }}>
            {when(share)}
          </div>
        </div>
        {row.p === null ? (
          <div style={{ display: "flex", fontFamily: "Barlow", fontSize: 36 }}>Et toi, tu dis quoi ?</div>
        ) : (
          <Points row={row} px={54} />
        )}
      </div>
    </div>
  );
}

// ---------- un soir : toutes ses affiches

const GAP = 14;
const GRID = { width: size.width - EDGE * 2, height: 372 };

function gridOf(count: number): { columns: number; rows: number } {
  const columns = count <= 2 ? 1 : count <= 6 ? 2 : 3;
  return { columns, rows: Math.ceil(count / columns) };
}

async function Tile({ row, league, width, height }: { row: ShareRow; league: League; width: number; height: number }) {
  const crest = Math.round(Math.min(height * 0.98, 150));
  const [lights, crests] = [matchLight(league, row.h, row.a), await rowPictures(row, crest)];
  const outcome = outcomeOf(row.hs, row.as);
  const glow = (light: Light, side: Side) => (
    <div
      style={{
        display: "flex",
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        backgroundImage: `radial-gradient(56% 150% at ${side === "home" ? 5 : 95}% 50%, ${light[0]} 0%, ${light[1]} 24%, ${light[2]} 62%, ${alpha(light[2], 0)} 100%)`,
      }}
    />
  );
  const digits = Math.round(Math.min(height * (row.p === null ? 0.5 : 0.42), 66));
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width,
        height,
        overflow: "hidden",
        borderRadius: 22,
        backgroundColor: "#101217",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {outcome !== "away" ? glow(lights[0], "home") : null}
      {outcome !== "home" ? glow(lights[1], "away") : null}
      <div style={{ display: "flex", marginLeft: 6 }}>{name(row.h, crests.home, crest)}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: "Archivo", fontSize: digits, lineHeight: 1, letterSpacing: "-0.02em" }}>
          {`${row.hs}-${row.as}`}
        </div>
        <Points row={row} px={Math.round(Math.max(22, height * 0.23))} />
      </div>
      <div style={{ display: "flex", marginRight: 6 }}>{name(row.a, crests.away, crest)}</div>
    </div>
  );
}

async function Evening({ share, league }: { share: SharePayload; league: League }) {
  const { columns, rows } = gridOf(share.r.length);
  const width = Math.floor(Math.min(640, (GRID.width - GAP * (columns - 1)) / columns));
  const height = Math.floor(Math.min(172, (GRID.height - GAP * (rows - 1)) / rows));
  const graded = share.r.filter((r) => r.p !== null);
  const total = graded.reduce((sum, r) => sum + (r.p ?? 0), 0);
  const good = graded.filter((r) => (r.p ?? 0) > 0).length;
  const title = `Les pronos ${ofPlayer(share.n)}`;
  const tiles = await Promise.all(share.r.map((row) => Tile({ row, league, width, height })));
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        position: "absolute",
        left: EDGE,
        right: EDGE,
        top: 34,
        bottom: 34,
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Logo px={36} />
          <div style={{ display: "flex", fontFamily: "Barlow", fontSize: 30, color: SOFT }}>{when(share)}</div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 10,
            fontFamily: "Archivo",
            letterSpacing: "-0.02em",
            fontSize: fitText(title, GRID.width, 50, 1).fontSize,
          }}
        >
          {title}
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: GAP }}>
        {tiles.map((tile, i) => (
          <div key={i} style={{ display: "flex" }}>
            {tile}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", fontFamily: "Barlow", fontSize: 32 }}>
        {graded.length === share.r.length
          ? `${total > 0 ? `+${formatPoints(total)} pts` : "0 pt"} · ${good} sur ${graded.length}`
          : `${plural(share.r.length, "prono")}. Et toi, tu dis quoi ?`}
      </div>
    </div>
  );
}

function when(share: SharePayload): string {
  const league = share.l === "nhl" ? "NHL" : "Ligue Magnus";
  if (!share.t) return `${league} · ${dayTitle(share.d)}`;
  // « samedi 9 janvier à 01:00 » → « samedi 9 janvier, 1 h ».
  const [, day, hour, minute] = /^(.+?),? (?:à )?0?(\d+):(\d+)$/.exec(KICKOFF.format(new Date(share.t))) ?? [];
  return `${league} · ${day}, ${hour} h${minute === "00" ? "" : ` ${minute}`}`;
}

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = readShare(token);
  const fonts = await shareFonts();

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          position: "relative",
          width: "100%",
          height: "100%",
          backgroundColor: NIGHT,
          color: INK,
          fontFamily: "Barlow",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!share ? (
          <Logo px={96} />
        ) : share.r.length === 1 ? (
          await Single({ share, league: share.l })
        ) : (
          await Evening({ share, league: share.l })
        )}
      </div>
    ),
    { ...size, fonts },
  );
}
