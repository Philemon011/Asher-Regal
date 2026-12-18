import Link from "next/link";
import { ShieldCheck } from "lucide-react";

// Rappel pour l'invité : sans compte, ses commandes restent sur ce téléphone.
export function GuestSaveBanner({ orderNumber }: { orderNumber?: number }) {
  return (
    <div className="mt-8 flex flex-col gap-4 rounded-3xl border border-olive/30 bg-sage/45 p-5 sm:flex-row sm:items-center sm:p-6">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface text-ink">
        <ShieldCheck className="size-5" aria-hidden="true" />
      </span>
      <div className="flex-1">
        <p className="font-semibold text-ink">Gardez vos commandes</p>
        <p className="mt-1 text-sm text-ink-soft">
          Sans compte, vous les retrouvez seulement sur ce téléphone.
          {orderNumber ? ` Notez votre numéro : ${orderNumber}.` : ""} Créez un
          compte en quelques secondes pour ne rien perdre.
        </p>
      </div>
      <Link
        href="/compte/creer"
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-cocoa px-5 text-sm font-semibold text-cream"
      >
        Créer mon compte
      </Link>
    </div>
  );
}
