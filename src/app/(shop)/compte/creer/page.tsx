import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GuestEmailForm, PasswordForm } from "@/components/auth/upgrade-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Créer mon compte",
  robots: { index: false, follow: false },
};

// Un invité devient client avec compte : mêmes commandes, mêmes demandes.
export default async function CreateAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/inscription");

  const guest = user.is_anonymous === true;

  // L'étape « mot de passe » n'est ouverte qu'à l'invité qui vient de confirmer son e-mail.
  if (!guest) {
    const cookieStore = await cookies();
    if (cookieStore.get("guest_upgrade")?.value !== user.id) {
      redirect("/compte/commandes");
    }
  }

  // Un client avec compte arrive ici juste après avoir confirmé son e-mail.
  let defaultEmail = "";
  if (guest) {
    const { data } = await supabase
      .from("orders")
      .select("contact_email")
      .neq("contact_email", "")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    defaultEmail = data?.contact_email ?? "";
  }

  return (
    <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <div className="text-center">
          <h1 className="font-display text-3xl uppercase leading-tight text-ink">
            {guest ? "Créer mon compte" : "Dernière étape"}
          </h1>
          <p className="mt-3 text-sm text-ink-soft">
            {guest
              ? "Gardez vos commandes et vos messages, et retrouvez-les depuis n'importe quel téléphone."
              : `E-mail confirmé (${user.email}). Choisissez votre mot de passe.`}
          </p>
        </div>
        <div className="mt-8">
          {guest ? <GuestEmailForm defaultEmail={defaultEmail} /> : <PasswordForm />}
        </div>
      </div>
    </section>
  );
}
