import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Comment Asher Regal collecte, utilise et protège vos données personnelles.",
};

const UPDATED = "17 décembre 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-8">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-ink-soft [&_strong]:font-semibold [&_strong]:text-ink">
        {children}
      </div>
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-olive">{children}</ul>;
}

export default function PrivacyPage() {
  return (
    <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <article className="mx-auto max-w-2xl">
        <header className="text-center">
          <h1 className="font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
            Politique de confidentialité
          </h1>
          <p className="mt-4 text-sm text-ink-soft">
            Dernière mise à jour : {UPDATED}
          </p>
        </header>

        <div className="mt-12 space-y-10">
          <p className="text-[15px] leading-relaxed text-ink-soft">
            Asher Regal est une pâtisserie artisanale basée à Cotonou (Bénin).
            Cette page explique simplement quelles informations nous recueillons
            quand vous utilisez ce site, pourquoi, et ce que vous pouvez faire
            pour les consulter, les corriger ou les supprimer. Nous ne vendons
            jamais vos données.
          </p>

          <Section title="1. Les informations que nous recueillons">
            <List>
              <li>
                <strong>Votre compte</strong> : votre adresse e-mail et votre mot
                de passe (enregistré sous forme chiffrée, illisible même pour
                nous), ou, si vous vous connectez avec Google, votre nom, votre
                prénom et votre adresse e-mail transmis par Google.
              </li>
              <li>
                <strong>Vos commandes</strong> : nom, prénom, numéro de
                téléphone, adresse de livraison, gâteaux choisis, date et heure
                souhaitées, message cadeau et remarques éventuels.
              </li>
              <li>
                <strong>Votre paiement</strong> : l&apos;opérateur choisi (Moov
                Money ou MTN MoMo) et la capture d&apos;écran du dépôt que vous
                nous envoyez. Nous ne recevons ni ne conservons jamais votre code
                secret Mobile Money.
              </li>
              <li>
                <strong>Vos demandes</strong> : les messages et photos que vous
                nous envoyez depuis « Nous écrire ».
              </li>
            </List>
          </Section>

          <Section title="2. Pourquoi nous les utilisons">
            <List>
              <li>préparer, livrer ou vous remettre vos commandes ;</li>
              <li>vérifier votre paiement ;</li>
              <li>
                vous tenir informé de l&apos;avancement de vos commandes et de nos
                réponses, par des notifications sur le site ;
              </li>
              <li>répondre à vos questions et réclamations ;</li>
              <li>sécuriser votre compte et empêcher les abus.</li>
            </List>
            <p>
              Nous n&apos;envoyons pas de publicité et n&apos;utilisons aucun
              outil de suivi publicitaire ou de mesure d&apos;audience.
            </p>
          </Section>

          <Section title="3. Qui peut les voir">
            <p>
              Seule l&apos;équipe d&apos;Asher Regal voit vos commandes, vos
              captures de paiement et vos demandes. Chaque client ne voit que ses
              propres informations. Les captures et les photos sont rangées dans
              un espace privé, accessible uniquement par des liens temporaires.
            </p>
            <p>Pour faire fonctionner le site, nous utilisons :</p>
            <List>
              <li>
                <strong>Supabase</strong>, qui héberge la base de données, les
                comptes et les fichiers ;
              </li>
              <li>
                <strong>Vercel</strong>, qui héberge le site ;
              </li>
              <li>
                <strong>Google</strong>, uniquement si vous choisissez de vous
                connecter avec votre compte Google.
              </li>
            </List>
            <p>
              Ces prestataires traitent vos données pour notre compte et ne
              peuvent pas les utiliser à d&apos;autres fins.
            </p>
          </Section>

          <Section title="4. Combien de temps nous les gardons">
            <List>
              <li>
                Vos commandes et leurs captures de paiement sont conservées tant
                que votre compte existe, pour le suivi et notre comptabilité.
              </li>
              <li>
                Les notifications déjà lues sont supprimées automatiquement au
                bout de 60 jours.
              </li>
              <li>
                Si vous demandez la suppression de votre compte, vos données
                personnelles sont effacées, sauf ce que la loi nous oblige à
                garder.
              </li>
            </List>
          </Section>

          <Section title="5. Cookies et stockage dans votre navigateur">
            <p>
              Nous utilisons uniquement les cookies nécessaires pour vous garder
              connecté. Votre panier est enregistré dans votre propre navigateur
              pour ne pas le perdre en changeant de page. Aucun cookie
              publicitaire n&apos;est utilisé.
            </p>
          </Section>

          <Section title="6. Vos droits">
            <p>
              Conformément au Code du numérique de la République du Bénin, vous
              pouvez à tout moment demander à consulter, corriger ou supprimer
              vos données, ou vous opposer à leur utilisation.
            </p>
            <p>
              Pour cela, écrivez-nous depuis la page{" "}
              <Link
                href="/aide?type=question"
                className="font-medium text-ink underline underline-offset-4"
              >
                Nous écrire
              </Link>
              . Nous vous répondons dans les meilleurs délais. Vous pouvez aussi
              adresser une réclamation à l&apos;Autorité de Protection des
              Données à caractère Personnel (APDP) du Bénin.
            </p>
          </Section>

          <Section title="7. Modifications">
            <p>
              Si cette politique change, nous mettrons à jour cette page et sa
              date en haut de page.
            </p>
          </Section>
        </div>
      </article>
    </section>
  );
}
