"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogIn, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// Choix proposé à un visiteur non connecté : continuer en invité (une session
// anonyme est ouverte sans rien lui demander) ou se connecter.
export function GuestChoice({
  next,
  guestTitle = "Commander sans compte",
  guestText = "Rapide : votre nom, votre téléphone, et c'est parti.",
}: {
  next: string;
  guestTitle?: string;
  guestText?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function continueAsGuest() {
    if (pending) return;
    setPending(true);
    setError(null);
    const { error: signInError } = await createClient().auth.signInAnonymously();
    if (signInError) {
      console.error("Session invitée impossible :", signInError.message);
      setError(
        signInError.status === 429
          ? "Trop de tentatives depuis cette connexion. Réessayez dans un moment, ou connectez-vous."
          : "Le mode invité n'est pas disponible pour le moment. Connectez-vous pour continuer."
      );
      setPending(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mx-auto mt-10 grid max-w-xl gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={continueAsGuest}
        disabled={pending}
        className="group flex flex-col items-start gap-3 rounded-3xl border-2 border-ink bg-surface p-5 text-left transition-colors hover:bg-rose/30 disabled:opacity-70"
      >
        <span className="grid size-11 place-items-center rounded-2xl bg-sage text-ink">
          {pending ? (
            <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <UserRound className="size-5" aria-hidden="true" />
          )}
        </span>
        <span>
          <span className="block text-base font-semibold text-ink">{guestTitle}</span>
          <span className="mt-1 block text-sm text-ink-soft">{guestText}</span>
        </span>
      </button>

      <Link
        href={`/connexion?next=${encodeURIComponent(next)}`}
        className="flex flex-col items-start gap-3 rounded-3xl border border-line bg-surface p-5 transition-colors hover:bg-rose/30"
      >
        <span className="grid size-11 place-items-center rounded-2xl bg-cream text-ink">
          <LogIn className="size-5" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-base font-semibold text-ink">J&apos;ai un compte</span>
          <span className="mt-1 block text-sm text-ink-soft">
            Connectez-vous pour retrouver toutes vos commandes.
          </span>
        </span>
      </Link>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800 sm:col-span-2">
          {error}
        </p>
      )}
    </div>
  );
}
