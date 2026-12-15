"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";
import { updateMomoSettings } from "@/app/(admin)/admin/reglages/actions";
import type { MomoFormState, MomoValues } from "@/lib/schemas/momo";

const field =
  "h-12 w-full rounded-2xl border bg-surface px-4 text-base text-ink outline-none transition placeholder:text-ink-soft/50 focus:border-ink focus:ring-4 focus:ring-accent/30";

const labelClass =
  "mb-2 block text-xs font-semibold uppercase tracking-wide text-ink";

const FIELDS: {
  name: keyof MomoValues;
  label: string;
  placeholder: string;
  hint: string;
  type: "tel" | "text";
}[] = [
  {
    name: "moov",
    label: "Numéro Moov Money",
    placeholder: "+229 01 XX XX XX XX",
    hint: "Laissez vide pour ne pas proposer Moov.",
    type: "tel",
  },
  {
    name: "mtn",
    label: "Numéro MTN MoMo",
    placeholder: "+229 01 XX XX XX XX",
    hint: "Laissez vide pour ne pas proposer MTN.",
    type: "tel",
  },
  {
    name: "accountName",
    label: "Nom affiché sur le compte (facultatif)",
    placeholder: "Ex. : Asher Regal",
    hint: "Aide le client à vérifier qu'il envoie au bon destinataire.",
    type: "text",
  },
];

export function MomoSettingsForm({ initial }: { initial: MomoValues }) {
  const [state, formAction, pending] = useActionState<MomoFormState, FormData>(
    updateMomoSettings,
    null
  );

  const values = state?.values ?? initial;
  const errors = state?.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      noValidate
      className="rounded-3xl border border-line bg-surface p-6 sm:p-8"
    >
      <h2 className="text-lg font-semibold text-ink">
        Paiement Mobile Money
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Les numéros sur lesquels les clients envoient le montant de leur
        commande. Un numéro vide n&apos;est pas affiché.
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {FIELDS.map((item) => (
          <div
            key={item.name}
            className={item.name === "accountName" ? "sm:col-span-2" : ""}
          >
            <label htmlFor={`momo-${item.name}`} className={labelClass}>
              {item.label}
            </label>
            <input
              id={`momo-${item.name}`}
              name={item.name}
              type={item.type}
              inputMode={item.type === "tel" ? "tel" : undefined}
              autoComplete="off"
              maxLength={item.name === "accountName" ? 60 : 25}
              defaultValue={values[item.name]}
              placeholder={item.placeholder}
              aria-invalid={!!errors[item.name]}
              aria-describedby={`momo-${item.name}-hint`}
              className={`${field} ${errors[item.name] ? "border-red-400" : "border-line"}`}
            />
            {errors[item.name] ? (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {errors[item.name]}
              </p>
            ) : (
              <p id={`momo-${item.name}-hint`} className="mt-2 text-xs text-ink-soft">
                {item.hint}
              </p>
            )}
          </div>
        ))}
      </div>

      {state?.error && (
        <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="mt-5 rounded-2xl bg-sage/70 p-4 text-sm text-ink">
          {state.success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border-2 border-ink bg-cocoa px-6 text-sm font-medium text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70"
      >
        {pending && (
          <LoaderCircle
            className="size-4 motion-safe:animate-spin"
            aria-hidden="true"
          />
        )}
        Enregistrer les numéros
      </button>
    </form>
  );
}
