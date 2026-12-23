import type { ReactNode } from "react";
import { ScreenTitle } from "@/components/Screen";

export const CONTACT = "contact@lanuitnhl.com";

// Page de texte, lisible sans compte (aide, confidentialité).
export default function PlainPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md pb-[calc(env(safe-area-inset-bottom)+48px)] pt-[env(safe-area-inset-top)]">
      <ScreenTitle back={{ href: "/", label: "Retour" }}>{title}</ScreenTitle>
      <div className="px-4 pt-2">{children}</div>
    </main>
  );
}

export function ContactLink() {
  return (
    <a href={`mailto:${CONTACT}`} className="font-semibold text-ink underline underline-offset-4">
      {CONTACT}
    </a>
  );
}
