"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";
import {
  PHOTO_ERRORS,
  PhotoPicker,
  uploadPhotos,
  usePickedPhotos,
} from "@/components/support/photo-picker";
import { SUPPORT_BODY_MAX } from "@/lib/support";

type ReplyResult = { ok: true } | { ok: false; code: string };

const ERRORS: Record<string, string> = {
  auth: "Votre session a expiré. Reconnectez-vous puis réessayez.",
  invalid: "Ce message n'a pas pu être envoyé. Réessayez.",
  photos: "Une des photos n'a pas pu être enregistrée. Réessayez.",
  too_many: "Vous avez envoyé beaucoup de messages aujourd'hui. Réessayez demain.",
  unknown: "Une erreur est survenue. Réessayez dans un instant.",
};

// Champ de réponse. Le client peut joindre des photos, pas l'admin.
export function ReplyBox({
  requestId,
  userId,
  allowPhotos,
  placeholder,
  hint,
  send,
}: {
  requestId: string;
  userId: string;
  allowPhotos: boolean;
  placeholder: string;
  hint?: string;
  send: (input: {
    requestId: string;
    body: string;
    attachments: string[];
  }) => Promise<ReplyResult>;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { photos, add, remove, clear } = usePickedPhotos();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!body.trim()) {
      setError("Écrivez votre message avant de l'envoyer.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      let attachments: string[] = [];
      if (allowPhotos && photos.length > 0) {
        const uploaded = await uploadPhotos(userId, photos);
        if (!uploaded.ok) {
          setError(PHOTO_ERRORS[uploaded.code] ?? ERRORS.unknown);
          return;
        }
        attachments = uploaded.paths;
      }

      const result = await send({ requestId, body: body.trim(), attachments });
      if (!result.ok) {
        setError(ERRORS[result.code] ?? ERRORS.unknown);
        return;
      }

      setBody("");
      clear();
      router.refresh();
    } catch (caught) {
      console.error("Réponse : erreur inattendue :", caught);
      setError(ERRORS.unknown);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <label htmlFor="reply-body" className="sr-only">
        Votre réponse
      </label>
      <textarea
        id="reply-body"
        rows={4}
        value={body}
        maxLength={SUPPORT_BODY_MAX}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder}
        className="w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink outline-none transition placeholder:text-ink-soft/50 focus:border-ink focus:ring-4 focus:ring-accent/30"
      />

      {allowPhotos && (
        <PhotoPicker photos={photos} onAdd={add} onRemove={remove} disabled={pending} />
      )}

      {hint && <p className="text-xs text-ink-soft">{hint}</p>}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-ink bg-cocoa px-6 text-sm font-medium text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70"
        >
          {pending ? (
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Envoyer
        </button>
      </div>
    </form>
  );
}
