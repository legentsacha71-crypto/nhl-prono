import { ImageResponse } from "next/og";
import { readShare, type SharePayload, type ShareRow } from "@/lib/shareToken";
import { shareFonts } from "@/lib/ogFonts";
import { getTeamColors } from "@/lib/nhlTeams";
import { getMagnusTeamColors } from "@/lib/magnusTeams";
import { dayTitle } from "@/lib/matchDayTypes";

// Image d'un partage de pronos (aperçu du lien dans WhatsApp, iMessage…, et
// image envoyée telle quelle quand le téléphone sait partager un fichier) :
// aux couleurs de l'appli, avec les pastilles des équipes. Le moteur d'image
// ne connaît que flexbox : chaque bloc a une taille fixe, sans fragments.

export const alt = "Mes pronos sur La Nuit Hockey";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SKY = "#38bdf8";
const ROWS_PER_COLUMN = 4;

const KICKOFF = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

function Badge({ abbrev, league, px }: { abbrev: string; league: "nhl" | "magnus"; px: number }) {
  const { primary, secondary } = league === "magnus" ? getMagnusTeamColors(abbrev) : getTeamColors(abbrev);
  return (
    <div
      style={{
        display: "flex",
        width: px,
        height: px,
        flexShrink: 0,
        borderRadius: px,
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: `linear-gradient(135deg, ${primary} 50%, ${secondary} 50%)`,
        color: "white",
        fontFamily: "Geist",
        fontWeight: 800,
        fontSize: Math.round(px * 0.3),
      }}
    >
      {abbrev}
    </div>
  );
}

function points(row: ShareRow): { text: string; color: string; bg: string } | null {
  if (row.p === null) return null;
  if (row.x) return { text: `+${row.p} exact`, color: "#fcd34d", bg: "rgba(245,158,11,0.2)" };
  if (row.p > 0) return { text: `+${row.p}`, color: "#6ee7b7", bg: "rgba(16,185,129,0.2)" };
  return { text: "0", color: "#a3a3a3", bg: "rgba(64,64,64,0.7)" };
}

function Big({ children, color = "white" }: { children: string; color?: string }) {
  return (
    <div style={{ display: "flex", fontFamily: "Bebas", fontSize: 220, lineHeight: 1, color, height: 200, alignItems: "center" }}>
      {children}
    </div>
  );
}

function Single({ share }: { share: SharePayload }) {
  const row = share.r[0];
  const pts = points(row);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 330 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Badge abbrev={row.h} league={share.l} px={150} />
        <div style={{ display: "flex", width: 48 }} />
        <Big>{String(row.hs)}</Big>
        <div style={{ display: "flex", width: 30 }} />
        <Big color={SKY}>-</Big>
        <div style={{ display: "flex", width: 30 }} />
        <Big>{String(row.as)}</Big>
        <div style={{ display: "flex", width: 48 }} />
        <Badge abbrev={row.a} league={share.l} px={150} />
      </div>
      {pts ? (
        <div
          style={{
            display: "flex",
            marginTop: 24,
            padding: "6px 28px",
            borderRadius: 999,
            backgroundColor: pts.bg,
            color: pts.color,
            fontFamily: "Bebas",
            fontSize: 52,
          }}
        >
          {row.x ? `+${row.p} pts · score exact` : `${pts.text} pts`}
        </div>
      ) : (
        <div style={{ display: "flex", height: 0 }} />
      )}
    </div>
  );
}

function Row({ row, league }: { row: ShareRow; league: "nhl" | "magnus" }) {
  const pts = points(row);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        width: 530,
        height: 70,
        padding: "0 16px",
        marginBottom: 12,
        borderRadius: 18,
        backgroundColor: "rgba(38,38,38,0.9)",
      }}
    >
      <Badge abbrev={row.h} league={league} px={44} />
      <div style={{ display: "flex", flexGrow: 1, justifyContent: "center", fontFamily: "Bebas", fontSize: 44, color: "white" }}>
        {`${row.h} ${row.hs}-${row.as} ${row.a}`}
      </div>
      <Badge abbrev={row.a} league={league} px={44} />
      {pts ? (
        <div
          style={{
            display: "flex",
            marginLeft: 12,
            padding: "2px 14px",
            borderRadius: 999,
            backgroundColor: pts.bg,
            color: pts.color,
            fontFamily: "Bebas",
            fontSize: 32,
          }}
        >
          {pts.text}
        </div>
      ) : (
        <div style={{ display: "flex", width: 0 }} />
      )}
    </div>
  );
}

function Day({ share }: { share: SharePayload }) {
  const left = share.r.slice(0, ROWS_PER_COLUMN);
  const right = share.r.slice(ROWS_PER_COLUMN, ROWS_PER_COLUMN * 2);
  const more = share.r.length - left.length - right.length;
  return (
    <div style={{ display: "flex", flexDirection: "column", height: 330, justifyContent: "center" }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {left.map((row, i) => (
            <Row key={i} row={row} league={share.l} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {right.map((row, i) => (
            <Row key={i} row={row} league={share.l} />
          ))}
        </div>
      </div>
      {more > 0 ? (
        <div style={{ display: "flex", justifyContent: "center", color: "#a3a3a3", fontFamily: "Geist", fontSize: 24 }}>
          {`+ ${more} autre${more > 1 ? "s" : ""} prono${more > 1 ? "s" : ""}`}
        </div>
      ) : (
        <div style={{ display: "flex", height: 0 }} />
      )}
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = readShare(token);
  const fonts = await shareFonts();

  if (!share) {
    return new ImageResponse(
      (
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0a0a0a",
            color: "white",
            fontFamily: "Geist",
            fontWeight: 800,
            fontSize: 56,
          }}
        >
          La Nuit Hockey · pronostique avec tes potes
        </div>
      ),
      { ...size, fonts },
    );
  }

  const graded = share.r.filter((r) => r.p !== null);
  const total = graded.reduce((sum, r) => sum + (r.p ?? 0), 0);
  const subtitle = `${share.l === "nhl" ? "NHL" : "Ligue Magnus"} · ${share.t ? KICKOFF.format(new Date(share.t)) : dayTitle(share.d)}`;
  const footer =
    share.k === "day" && graded.length === share.r.length ? `Total de la soirée : +${total} pts` : "Et toi, tu dis quoi ?";

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: "40px 56px",
          backgroundColor: "#0a0a0a",
          backgroundImage: "radial-gradient(circle at 12% 0%, rgba(14,165,233,0.35), rgba(10,10,10,0) 55%)",
          color: "white",
          fontFamily: "Geist",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 56 }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800 }}>
            <div style={{ display: "flex" }}>La Nuit</div>
            <div style={{ display: "flex", color: SKY, marginLeft: 12 }}>Hockey</div>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#a3a3a3" }}>{subtitle}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", height: 84, fontSize: 52, fontWeight: 800 }}>
          <div style={{ display: "flex" }}>{share.k === "prono" ? "Le prono de" : "Les pronos de"}</div>
          <div style={{ display: "flex", color: SKY, marginLeft: 14 }}>{share.n}</div>
        </div>

        {share.k === "prono" ? <Single share={share} /> : <Day share={share} />}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 40, fontSize: 28 }}>
          <div style={{ display: "flex", color: "#d4d4d4" }}>{footer}</div>
          <div style={{ display: "flex", color: SKY, fontWeight: 800 }}>Viens pronostiquer sur La Nuit Hockey</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
