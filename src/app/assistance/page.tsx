import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import PlainPage, { ContactLink } from "@/components/PlainPage";

export const metadata: Metadata = {
  title: "Aide · La Nuit Hockey",
};

const FAQ = [
  {
    question: "Comment faire un prono\u00a0?",
    answer:
      "Touche un match, puis l’équipe qui gagne\u00a0: un score se met tout seul, et tu l’ajustes. C’est enregistré tout de suite. Tu peux le changer jusqu’au début du match.",
  },
  {
    question: "Comment sont comptés les points\u00a0?",
    answer:
      "Tu marques des points si tu trouves le vainqueur, ou le match nul. Moins c’était attendu, plus tu en marques. Avec le score exact, tu gagnes un bonus de 15 à 300 points. On compte le score après 60 minutes de jeu, sans la prolongation ni les tirs au but.",
  },
  {
    question: "Comment jouer avec mes potes\u00a0?",
    answer:
      "Dans l’onglet des ligues, crée ta ligue et envoie-leur le code. Tu as reçu un code\u00a0? Touche «\u00a0J’ai un code\u00a0». Avec un lien d’invitation, il n’y a rien à taper.",
  },
  {
    question: "J’ai oublié mon mot de passe",
    answer: "Écris-nous depuis l’adresse e-mail de ton compte, on t’aide à en choisir un nouveau.",
  },
  {
    question: "Un score est faux ou en retard",
    answer:
      "Les calendriers et les scores arrivent automatiquement de sources publiques. Un écart se corrige en général en quelques minutes. Si ça dure, écris-nous.",
  },
  {
    question: "Est-ce qu’on parie de l’argent\u00a0?",
    answer:
      "Non. La Nuit Hockey est un jeu gratuit, sans mise ni gain d’argent. On y gagne seulement des points, pour le classement.",
  },
  {
    question: "Comment supprimer mon compte\u00a0?",
    answer:
      "Ouvre le menu, les trois barres en haut à gauche, puis «\u00a0Supprimer mon compte\u00a0». Ton compte et tes données sont effacés pour de bon.",
  },
  {
    question: "L’appli est-elle liée à la NHL ou à la Ligue Magnus\u00a0?",
    answer:
      "Non. La Nuit Hockey est une appli indépendante. Elle n’est ni affiliée à la NHL, à ses équipes, à la Fédération française de hockey sur glace (FFHG, Ligue Magnus) ou à ses clubs, ni approuvée ou sponsorisée par eux. Les noms et les logos des ligues et des équipes appartiennent à leurs propriétaires et ne servent qu’à désigner les matchs.",
  },
];

export default function AssistancePage() {
  return (
    <PlainPage title="Aide">
      <ul>
        {FAQ.map(({ question, answer }, i) => (
          <li key={question} className={i > 0 ? "border-t border-line" : ""}>
            <details className="group">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
                <h2 className="min-w-0 flex-1 text-[17px] font-semibold leading-[22px]">{question}</h2>
                <ChevronDown
                  size={20}
                  strokeWidth={2.4}
                  aria-hidden="true"
                  className="flex-none text-mute transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 pr-8 text-[17px] leading-[24px] text-soft">{answer}</p>
            </details>
          </li>
        ))}
      </ul>
      <section className="relief mt-6 rounded-[20px] bg-[#14161c] p-5">
        <h2 className="font-title text-lg leading-6">Une autre question&nbsp;?</h2>
        <p className="mt-1 text-[17px] leading-[24px] text-soft">
          Écris-nous à <ContactLink />, on te répond au plus vite.
        </p>
      </section>
    </PlainPage>
  );
}
