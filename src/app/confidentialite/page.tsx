import type { Metadata } from "next";
import type { ReactNode } from "react";
import PlainPage, { ContactLink } from "@/components/PlainPage";

export const metadata: Metadata = {
  title: "Politique de confidentialité · La Nuit Hockey",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 text-[17px] leading-[25px] text-soft">
      <h2 className="font-title mb-2 text-lg leading-6 text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Item({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li>
      <span className="font-semibold text-ink">{name}</span>&nbsp;: {children}
    </li>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <PlainPage title="Confidentialité">
      <p className="text-[15px] leading-5 text-mute">Dernière mise à jour&nbsp;: juillet 2026</p>

      <Section title="1. Qui sommes-nous&nbsp;?">
        <p>
          La Nuit Hockey est une application de pronostics de scores de hockey NHL entre amis, développée et éditée à
          titre personnel. Pour toute question relative à cette politique ou à vos données, contactez-nous à l’adresse&nbsp;:{" "}
          <ContactLink />.
        </p>
      </Section>

      <Section title="2. Données que nous collectons">
        <ul className="space-y-2">
          <Item name="Compte">
            adresse email et mot de passe (le mot de passe n’est jamais stocké en clair, il est géré par notre
            prestataire d’authentification).
          </Item>
          <Item name="Profil">pseudo et, si vous choisissez d’en ajouter une, photo de profil.</Item>
          <Item name="Pronostics">
            les scores que vous pronostiquez pour chaque match et les points obtenus une fois les matchs terminés.
          </Item>
          <Item name="Ligues">
            les groupes privés (ligues entre amis) que vous créez ou rejoignez via un code d’invitation, et les messages
            que vous y envoyez.
          </Item>
        </ul>
        <p className="mt-3">
          Nous ne collectons aucune donnée de paiement&nbsp;: l’app ne propose aujourd’hui aucun achat ni abonnement payant.
        </p>
      </Section>

      <Section title="3. Pourquoi nous collectons ces données">
        <p>
          Ces informations servent uniquement au fonctionnement de l’app&nbsp;: vous authentifier, afficher votre profil et
          vos pronostics aux autres membres de vos ligues, calculer et afficher les classements. Nous ne vendons ni ne
          partageons vos données avec des régies publicitaires ou des tiers à des fins commerciales.
        </p>
      </Section>

      <Section title="4. Hébergement et sous-traitants">
        <p>
          Vos données sont hébergées par <span className="text-ink">Supabase</span> (base de données et
          authentification) et l’application est servie par <span className="text-ink">Vercel</span>. Ces prestataires
          agissent en tant que sous-traitants techniques et n’utilisent pas vos données à leurs propres fins.
        </p>
      </Section>

      <Section title="5. Vos droits">
        <p>
          Conformément au RGPD, vous pouvez à tout moment demander l’accès, la correction ou la suppression de vos
          données en nous contactant à <ContactLink />. Vous pouvez également supprimer votre compte directement depuis
          la page <span className="text-ink">Profil</span> de l’app.
        </p>
      </Section>

      <Section title="6. Conservation des données">
        <p>
          Vos données sont conservées tant que votre compte est actif. Elles sont supprimées dans un délai raisonnable
          après la suppression de votre compte.
        </p>
      </Section>
    </PlainPage>
  );
}
