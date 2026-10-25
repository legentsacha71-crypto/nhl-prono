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
