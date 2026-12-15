"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ImageUp, LoaderCircle, X } from "lucide-react";
import { submitPaymentProof } from "@/app/(shop)/commandes/actions";
import { ImageError, compressImage } from "@/lib/image-compress";
import {
  MOMO_OPERATORS,
  PAYMENT_PROOF_BUCKET,
  type MomoOperator,
} from "@/lib/payment";
import { createClient } from "@/lib/supabase/client";

type Props = {
  orderId: string;
  userId: string;
  orderNumber: number;
  amount: string;
  dueLabel: string;
  numbers: { operator: MomoOperator; number: string }[];
  accountName: string;
  rejected: boolean;
};

// Nom de fichier aléatoire. crypto.randomUUID() n'existe qu'en https (ou sur
// localhost) : sur un téléphone en http://192.168…, il est absent.
function randomName() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value.replace(/\s+/g, ""));
      setCopied(true);
    } catch {
      // Copie refusée par le navigateur : le numéro reste lisible à l'écran.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copier ${label}`}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-rose/60"
    >
      {copied ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? "Copié" : "Copier"}</span>
    </button>
  );
}

const ERRORS: Record<string, string> = {
  type: "Choisissez une image (capture d'écran en PNG ou JPEG).",
  size: "Cette image est trop lourde.",
  decode: "Cette image ne peut pas être lue. Essayez une autre capture.",
  output: "Cette image est trop lourde, même compressée.",
  auth: "Votre session a expiré. Reconnectez-vous puis réessayez.",
  invalid: "La capture n'a pas pu être enregistrée. Réessayez.",
  expired: "Le délai de paiement de cette commande est dépassé.",
  closed: "Cette commande n'attend plus de capture. Actualisez la page.",
  upload: "L'envoi a échoué. Vérifiez votre connexion et réessayez.",
  unknown: "Une erreur est survenue. Réessayez dans un instant.",
};

export function MomoPayment({
  orderId,
  userId,
  orderNumber,
  amount,
  dueLabel,
  numbers,
  accountName,
  rejected,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [operator, setOperator] = useState<MomoOperator | null>(
    numbers.length === 1 ? numbers[0].operator : null
  );
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Libère l'aperçu en mémoire quand il change ou que le bloc disparaît.
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function chooseFile(next: File | null) {
    setError(null);
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : null);
  }

  function clearFile() {
    chooseFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    if (!operator) {
      setError("Indiquez le réseau utilisé pour le dépôt (Moov ou MTN).");
      return;
    }
    if (!file) {
      setError("Ajoutez la capture d'écran de votre dépôt.");
      return;
    }

    setPending(true);
    try {
      // Réduit la taille et retire les métadonnées de la photo.
      const blob = await compressImage(file);
      const extension = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/${orderId}/${randomName()}.${extension}`;

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from(PAYMENT_PROOF_BUCKET)
        .upload(path, blob, { contentType: blob.type, upsert: false });

      if (uploadError) {
        console.error("Envoi de la capture impossible :", uploadError.message);
        setError(ERRORS.upload);
        return;
      }

      const result = await submitPaymentProof(orderId, path, operator);
      if (!result.ok) {
        setError(ERRORS[result.code] ?? ERRORS.unknown);
        return;
      }

      router.refresh();
    } catch (caught) {
      if (!(caught instanceof ImageError)) {
        console.error("Capture de paiement : erreur inattendue :", caught);
      }
      setError(
        caught instanceof ImageError
          ? ERRORS[caught.code]
          : ERRORS.unknown
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6 rounded-3xl border border-line bg-surface p-5 sm:p-8">
      <h2 className="font-display text-2xl text-ink">Paiement Mobile Money</h2>

      {rejected && (
        <p
          role="alert"
          className="mt-4 rounded-2xl bg-rose/70 p-4 text-sm text-ink"
        >
          Votre capture n&apos;a pas pu être validée. Vérifiez votre dépôt et
          envoyez une nouvelle capture.
        </p>
      )}

      <ol className="mt-5 space-y-6 text-sm text-ink">
        <li>
          <p className="font-semibold">
            1. Envoyez{" "}
            <span className="whitespace-nowrap font-display text-lg">
              {amount}
            </span>{" "}
            sur l&apos;un de ces numéros
          </p>

          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {numbers.map((item) => (
              <li
                key={item.operator}
                className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl p-4 ${MOMO_OPERATORS[item.operator].tint}`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {MOMO_OPERATORS[item.operator].label}
                  </p>
                  <p className="mt-0.5 whitespace-nowrap text-base font-semibold text-ink">
                    {item.number}
                  </p>
                </div>
                <CopyButton
                  value={item.number}
                  label={`le numéro ${MOMO_OPERATORS[item.operator].label}`}
                />
              </li>
            ))}
          </ul>

          {accountName && (
            <p className="mt-3 text-ink-soft">
              Nom du compte : <strong className="text-ink">{accountName}</strong>
            </p>
          )}
          <p className="mt-2 text-ink-soft">
            Motif du transfert :{" "}
            <strong className="text-ink">Commande {orderNumber}</strong>
          </p>
        </li>

        <li>
          <p className="font-semibold">
            2. Faites une capture d&apos;écran du message de confirmation
          </p>
          <p className="mt-1 text-ink-soft">
            Le montant, la date et la référence du transfert doivent être
            visibles.
          </p>
        </li>

        <li>
          <p className="font-semibold">3. Envoyez-nous la capture</p>

          <form onSubmit={onSubmit} noValidate className="mt-3 space-y-4">
            {numbers.length > 1 && (
              <fieldset>
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink">
                  Réseau utilisé
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {numbers.map((item) => (
                    <label
                      key={item.operator}
                      className="flex cursor-pointer items-center justify-center rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink transition-colors has-[:checked]:border-ink has-[:checked]:bg-rose/40 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/40"
                    >
                      <input
                        type="radio"
                        name="operator"
                        value={item.operator}
                        checked={operator === item.operator}
                        onChange={() => setOperator(item.operator)}
                        className="sr-only"
                      />
                      {MOMO_OPERATORS[item.operator].label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {preview ? (
              <div className="relative w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) */}
                <img
                  src={preview}
                  alt="Aperçu de votre capture"
                  className="max-h-72 rounded-2xl border border-line object-contain"
                />
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Retirer cette capture"
                  className="absolute -right-2 -top-2 grid size-8 place-items-center rounded-full border border-line bg-surface text-ink shadow"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cream/60 px-4 py-8 text-center transition-colors hover:border-ink has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/40">
                <ImageUp className="size-7 text-ink-soft" aria-hidden="true" />
                <span className="text-sm font-medium text-ink">
                  Choisir la capture d&apos;écran
                </span>
                <span className="text-xs text-ink-soft">PNG ou JPEG</span>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) =>
                    chooseFile(event.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                />
              </label>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-cocoa px-8 font-display text-sm uppercase tracking-wide text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70 sm:w-auto"
            >
              {pending && (
                <LoaderCircle
                  className="size-4 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              )}
              Envoyer la capture
            </button>
          </form>
        </li>
      </ol>

      <p className="mt-6 rounded-2xl bg-vanilla/80 p-4 text-xs text-ink">
        À payer avant le <strong>{dueLabel}</strong>. Sans capture d&apos;ici
        là, la commande sera annulée automatiquement.
      </p>
    </div>
  );
}
