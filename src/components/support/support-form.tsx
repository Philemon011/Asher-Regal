"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { createSupportRequest } from "@/app/(shop)/aide/actions";
import {
  PHOTO_ERRORS,
  PhotoPicker,
  uploadPhotos,
  usePickedPhotos,
} from "@/components/support/photo-picker";
import { Select } from "@/components/ui/select";
import { isValidPhone } from "@/lib/schemas/checkout";
import {
  SUPPORT_BODY_MAX,
  SUPPORT_SUBJECT_MAX,
  SUPPORT_TYPES,
  SUPPORT_TYPE_ORDER,
  type SupportType,
} from "@/lib/support";

export type OrderOption = { id: string; title: string; detail: string };

const field =
  "w-full rounded-2xl border bg-surface px-4 text-base text-ink outline-none transition placeholder:text-ink-soft/50 focus:border-ink focus:ring-4 focus:ring-accent/30";

const labelClass =
  "mb-2 block text-xs font-semibold uppercase tracking-caps text-ink";

const ERRORS: Record<string, string> = {
  auth: "Votre session a expiré. Reconnectez-vous puis réessayez.",
  invalid: "Vérifiez les informations du formulaire puis réessayez.",
  order_required: "Choisissez la commande concernée.",
  photos: "Une des photos n'a pas pu être enregistrée. Réessayez.",
  too_many: "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Réessayez demain.",
  unknown: "Une erreur est survenue. Réessayez dans un instant.",
};

type Errors = Partial<
  Record<"type" | "order" | "subject" | "body" | "name" | "phone", string>
>;

export function SupportForm({
  userId,
  orders,
  initialType,
  initialOrderId,
  askContact = false,
}: {
  userId: string;
  orders: OrderOption[];
  initialType: SupportType | null;
  initialOrderId: string | null;
  askContact?: boolean;
}) {
  const router = useRouter();
  const [type, setType] = useState<SupportType | null>(initialType);
  const [orderId, setOrderId] = useState(initialOrderId ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { photos, add, remove } = usePickedPhotos();

  const needsOrder = type ? SUPPORT_TYPES[type].needsOrder : false;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    const next: Errors = {};
    if (!type) next.type = "Choisissez le type de votre demande.";
    if (needsOrder && !orderId) next.order = "Choisissez la commande concernée.";
    if (subject.trim().length < 3) next.subject = "Indiquez un sujet (3 caractères minimum).";
    if (body.trim().length < 10) next.body = "Décrivez votre demande (10 caractères minimum).";
    if (askContact && contactName.trim().length < 2) next.name = "Indiquez votre nom.";
    if (askContact && !isValidPhone(contactPhone.trim())) {
      next.phone = "Entrez un numéro valide, par exemple 01 64 00 00 00.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !type) return;

    setPending(true);
    try {
      const uploaded = await uploadPhotos(userId, photos);
      if (!uploaded.ok) {
        setError(PHOTO_ERRORS[uploaded.code] ?? ERRORS.unknown);
        return;
      }

      const result = await createSupportRequest({
        type,
        orderId: orderId || null,
        subject: subject.trim(),
        body: body.trim(),
        attachments: uploaded.paths,
        contactName: askContact ? contactName.trim() : undefined,
        contactPhone: askContact ? contactPhone.trim() : undefined,
      });

      if (!result.ok) {
        if (result.code === "order_required") {
          setErrors({ order: ERRORS.order_required });
        } else {
          setError(ERRORS[result.code] ?? ERRORS.unknown);
        }
        return;
      }

      router.push(`/compte/demandes/${result.id}`);
    } catch (caught) {
      console.error("Demande : erreur inattendue :", caught);
      setError(ERRORS.unknown);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-7">
      <fieldset>
        <legend className={labelClass}>Votre demande concerne</legend>
        <div className="grid grid-cols-2 gap-3">
          {SUPPORT_TYPE_ORDER.map((key) => {
            const item = SUPPORT_TYPES[key];
            return (
              <label
                key={key}
                className="flex cursor-pointer flex-col gap-0.5 rounded-2xl border border-line bg-surface p-4 transition-colors has-[:checked]:border-ink has-[:checked]:bg-rose/30 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/40"
              >
                <input
                  type="radio"
                  name="type"
                  value={key}
                  checked={type === key}
                  onChange={() => {
                    setType(key);
                    setErrors((current) => ({ ...current, type: undefined }));
                  }}
                  className="sr-only"
                />
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${item.tint}`}
                  />
                  {item.label}
                </span>
                <span className="text-xs text-ink-soft">{item.hint}</span>
              </label>
            );
          })}
        </div>
        {errors.type && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {errors.type}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor="support-order" className={labelClass}>
          Commande concernée{needsOrder ? "" : " (facultatif)"}
        </label>
        {orders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-ink-soft">
            Vous n&apos;avez pas encore de commande.
          </p>
        ) : (
          <Select
            id="support-order"
            value={orderId}
            onValueChange={(next) => {
              setOrderId(next);
              setErrors((current) => ({ ...current, order: undefined }));
            }}
            invalid={!!errors.order}
            placeholder="Choisissez une commande"
            options={[
              ...(needsOrder
                ? []
                : [{ value: "", label: "Aucune commande en particulier" }]),
              ...orders.map((order) => ({
                value: order.id,
                label: order.title,
                hint: order.detail,
              })),
            ]}
          />
        )}
        {errors.order && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {errors.order}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="support-subject" className={labelClass}>
          Sujet
        </label>
        <input
          id="support-subject"
          type="text"
          value={subject}
          maxLength={SUPPORT_SUBJECT_MAX}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="Ex. : Gâteau arrivé abîmé"
          aria-invalid={!!errors.subject}
          className={`${field} h-12 ${errors.subject ? "border-red-400" : "border-line"}`}
        />
        {errors.subject && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {errors.subject}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="support-body" className={labelClass}>
          Votre message
        </label>
        <textarea
          id="support-body"
          rows={6}
          value={body}
          maxLength={SUPPORT_BODY_MAX}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Expliquez-nous ce qui s'est passé, ou ce que vous souhaitez."
          aria-invalid={!!errors.body}
          className={`${field} resize-y py-3 ${errors.body ? "border-red-400" : "border-line"}`}
        />
        <div className="mt-1 flex justify-between gap-3 text-xs text-ink-soft">
          {errors.body ? (
            <p role="alert" className="text-sm text-red-700">
              {errors.body}
            </p>
          ) : (
            <span />
          )}
          <span>
            {body.length}/{SUPPORT_BODY_MAX}
          </span>
        </div>
      </div>

      {askContact && (
        <fieldset>
          <legend className={labelClass}>Pour vous répondre</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="support-name" className="sr-only">
                Votre nom
              </label>
              <input
                id="support-name"
                type="text"
                autoComplete="name"
                value={contactName}
                maxLength={120}
                onChange={(event) => setContactName(event.target.value)}
                placeholder="Votre nom"
                aria-invalid={!!errors.name}
                className={`${field} h-12 ${errors.name ? "border-red-400" : "border-line"}`}
              />
              {errors.name && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="support-phone" className="sr-only">
                Votre téléphone
              </label>
              <input
                id="support-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={contactPhone}
                maxLength={20}
                onChange={(event) => setContactPhone(event.target.value)}
                placeholder="Téléphone"
                aria-invalid={!!errors.phone}
                className={`${field} h-12 ${errors.phone ? "border-red-400" : "border-line"}`}
              />
              {errors.phone && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            Vous verrez aussi notre réponse ici, sur ce téléphone.
          </p>
        </fieldset>
      )}

      <div>
        <p className={labelClass}>Photos</p>
        <PhotoPicker
          photos={photos}
          onAdd={add}
          onRemove={remove}
          disabled={pending}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-cocoa px-8 font-display text-sm uppercase tracking-caps text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70 sm:w-auto"
      >
        {pending && (
          <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
        )}
        Envoyer ma demande
      </button>
    </form>
  );
}
