import crypto from "node:crypto";

// Contenu d'une image de partage (pronos d'un joueur), rangé dans le lien
// lui-même : pas de table à créer. Le lien est signé par le serveur, qui l'a
// rempli avec les vrais pronos du joueur : personne ne peut fabriquer une
// fausse image en modifiant l'adresse.

export type ShareRow = {
  h: string; // équipe à domicile
  a: string; // équipe à l'extérieur
  hs: number;
  as: number;
  p: number | null; // points, une fois le match noté
  x: 0 | 1; // score exact
};

export type SharePayload = {
  v: 1;
  n: string; // pseudo
  k: "prono" | "day";
  l: "nhl" | "magnus";
  d: string; // jour de match AAAA-MM-JJ
  t?: string; // coup d'envoi (un seul prono)
  r: ShareRow[];
};

function key(): Buffer {
  return crypto.createHmac("sha256", process.env.CRON_SECRET ?? "").update("partage-v1").digest();
}

function sign(body: string): string {
  return crypto.createHmac("sha256", key()).update(body).digest("base64url").slice(0, 22);
}

export function signShare(payload: SharePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readShare(token: string): SharePayload | null {
  const [body, signature] = decodeURIComponent(token).split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SharePayload;
    if (p.v !== 1 || !Array.isArray(p.r) || typeof p.n !== "string") return null;
    return p;
  } catch {
    return null;
  }
}
