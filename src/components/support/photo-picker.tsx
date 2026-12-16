"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { ImageError, compressImage } from "@/lib/image-compress";
import { randomName } from "@/lib/random-name";
import { SUPPORT_BUCKET, SUPPORT_MAX_PHOTOS } from "@/lib/support";
import { createClient } from "@/lib/supabase/client";

export type PickedPhoto = { id: string; file: File; preview: string };

// Photos choisies, avec aperçus libérés automatiquement.
export function usePickedPhotos() {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const latest = useRef<PickedPhoto[]>([]);

  useEffect(() => {
    latest.current = photos;
  }, [photos]);

  useEffect(
    () => () => latest.current.forEach((photo) => URL.revokeObjectURL(photo.preview)),
    []
  );

  function add(files: FileList | null) {
    if (!files) return;
    const room = SUPPORT_MAX_PHOTOS - photos.length;
    const next = Array.from(files)
      .slice(0, Math.max(0, room))
      .map((file) => ({
        id: randomName(),
        file,
        preview: URL.createObjectURL(file),
      }));
    setPhotos((current) => [...current, ...next]);
  }

  function remove(id: string) {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return current.filter((photo) => photo.id !== id);
    });
  }

  function clear() {
    photos.forEach((photo) => URL.revokeObjectURL(photo.preview));
    setPhotos([]);
  }

  return { photos, add, remove, clear };
}

// Compresse (et retire les métadonnées), puis dépose dans l'espace privé.
// Renvoie les chemins enregistrés, ou un code d'erreur.
export async function uploadPhotos(
  userId: string,
  photos: PickedPhoto[]
): Promise<{ ok: true; paths: string[] } | { ok: false; code: string }> {
  const supabase = createClient();
  const paths: string[] = [];

  for (const photo of photos) {
    let blob: Blob;
    try {
      blob = await compressImage(photo.file);
    } catch (caught) {
      return {
        ok: false,
        code: caught instanceof ImageError ? caught.code : "decode",
      };
    }
    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${randomName()}.${extension}`;
    const { error } = await supabase.storage
      .from(SUPPORT_BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) {
      console.error("Photo de demande : envoi impossible :", error.message);
      return { ok: false, code: "upload" };
    }
    paths.push(path);
  }

  return { ok: true, paths };
}

export const PHOTO_ERRORS: Record<string, string> = {
  type: "Choisissez des images (JPEG, PNG ou WebP).",
  size: "Une des photos est trop lourde.",
  decode: "Une des photos ne peut pas être lue. Essayez-en une autre.",
  output: "Une des photos est trop lourde, même compressée.",
  upload: "L'envoi des photos a échoué. Vérifiez votre connexion et réessayez.",
};

export function PhotoPicker({
  photos,
  onAdd,
  onRemove,
  disabled,
}: {
  photos: PickedPhoto[];
  onAdd: (files: FileList | null) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= SUPPORT_MAX_PHOTOS;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {photos.map((photo) => (
        <div key={photo.id} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) */}
          <img
            src={photo.preview}
            alt="Photo jointe"
            className="size-20 rounded-2xl border border-line object-cover"
          />
          <button
            type="button"
            onClick={() => onRemove(photo.id)}
            disabled={disabled}
            aria-label="Retirer cette photo"
            className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border border-line bg-surface text-ink shadow disabled:opacity-50"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}

      {!full && (
        <label
          className={`flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-cream/60 text-center text-[11px] text-ink-soft transition-colors hover:border-ink has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/40 ${
            disabled ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <ImagePlus className="size-5" aria-hidden="true" />
          Photo
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={disabled}
            onChange={(event) => {
              onAdd(event.target.files);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="sr-only"
          />
        </label>
      )}

      <p className="w-full text-xs text-ink-soft">
        Jusqu&apos;à {SUPPORT_MAX_PHOTOS} photos (facultatif).
      </p>
    </div>
  );
}
