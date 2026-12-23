import { hapticTap, nativeShare } from "@/lib/native";

// Partage d'un message : menu de partage du téléphone (WhatsApp, SMS…) —
// natif dans l'appli, web sinon — ou à défaut copie du message. Renvoie
// "copied" quand le message a été copié, pour que le bouton l'indique.
export async function shareOrCopy(content: {
  title: string;
  text: string;
  url: string;
}): Promise<"shared" | "copied" | "prompted"> {
  void hapticTap();
  if (await nativeShare(content)) return "shared";
  if (navigator.share) {
    try {
      await navigator.share(content);
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return "shared";
    }
  }
  const message = `${content.text}\n${content.url}`;
  try {
    await navigator.clipboard.writeText(message);
    return "copied";
  } catch {
    try {
      window.prompt("Copie ce message :", message);
    } catch {
      // Ni partage, ni copie, ni boîte de dialogue : rien de plus à faire.
    }
    return "prompted";
  }
}

// Image d'un lien de pronos (/partage/…), récupérée à l'avance : Safari
// n'accepte de partager un fichier que juste après le geste du joueur.
export async function fetchShareImage(url: string): Promise<File | null> {
  try {
    const res = await fetch(`${url}/opengraph-image`);
    if (!res.ok) return null;
    return new File([await res.blob()], "mes-pronos.png", { type: "image/png" });
  } catch {
    return null;
  }
}

// Partage d'un lien de pronos en image : l'image elle-même quand le
// téléphone sait partager un fichier depuis la page, sinon le lien, dont
// WhatsApp, iMessage… affichent l'image en aperçu.
export async function shareImageLink(content: {
  title: string;
  text: string;
  url: string;
  file: File | null;
}): Promise<"shared" | "copied" | "prompted"> {
  const { file, ...link } = content;
  if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      void hapticTap();
      await navigator.share({ files: [file], text: `${link.text}\n${link.url}` });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return "shared";
    }
  }
  return shareOrCopy(link);
}
