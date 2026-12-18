"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";
import {
  linkGuestEmail,
  setAccountPassword,
  type UpgradeState,
} from "@/app/(shop)/compte/creer/actions";

const inputClass = (hasError: boolean) =>
  `h-14 w-full rounded-2xl border bg-surface px-4 text-base text-ink outline-none transition placeholder:text-ink-soft/50 focus:border-ink focus:ring-4 focus:ring-accent/30 ${
    hasError ? "border-red-400" : "border-line"
  }`;

const labelClass =
  "mb-2 block text-xs font-semibold uppercase tracking-caps text-ink";

const buttonClass =
  "flex h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-cocoa font-display text-base uppercase tracking-caps text-cream shadow-[0_10px_28px_-14px_rgba(74,52,52,0.6)] transition-transform motion-safe:active:scale-95 disabled:opacity-70";

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button type="submit" disabled={pending} className={buttonClass}>
      {pending ? (
        <>
          <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          Un instant…
        </>
      ) : (
        label
      )}
    </button>
  );
}

function ErrorBox({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
      {message}
    </p>
  );
}

export function GuestEmailForm({ defaultEmail }: { defaultEmail: string }) {
  const [state, formAction, pending] = useActionState<UpgradeState, FormData>(
    linkGuestEmail,
    null
  );

  if (state?.notice === "check-email") {
    return (
      <div className="text-center" role="status">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-sage text-ink">
          <MailCheck className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 font-display text-2xl text-ink">Vérifiez votre boîte mail</h2>
        <p className="mt-3 text-sm text-ink-soft">
          Nous avons envoyé un lien à <strong className="text-ink">{state.email}</strong>.
          Ouvrez-le <strong className="text-ink">sur ce téléphone</strong>, puis choisissez
          votre mot de passe.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      <ErrorBox message={state?.error} />
      <div>
        <label htmlFor="email" className={labelClass}>
          Votre e-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={state?.email ?? defaultEmail}
          placeholder="vous@exemple.com"
          className={inputClass(!!state?.error)}
        />
      </div>
      <Submit pending={pending} label="Continuer" />
    </form>
  );
}

export function PasswordForm() {
  const [state, formAction, pending] = useActionState<UpgradeState, FormData>(
    setAccountPassword,
    null
  );
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";

  return (
    <form action={formAction} noValidate className="space-y-5">
      <ErrorBox message={state?.error} />
      <div>
        <label htmlFor="password" className={labelClass}>
          Mot de passe
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={type}
            autoComplete="new-password"
            required
            maxLength={72}
            className={`${inputClass(!!state?.error)} pr-14`}
          />
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-soft transition-colors hover:bg-rose"
          >
            {show ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          8 caractères minimum, avec au moins une lettre et un chiffre.
        </p>
      </div>
      <div>
        <label htmlFor="confirmPassword" className={labelClass}>
          Confirmez le mot de passe
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type={type}
          autoComplete="new-password"
          required
          maxLength={72}
          className={inputClass(!!state?.error)}
        />
      </div>
      <Submit pending={pending} label="Créer mon compte" />
    </form>
  );
}
