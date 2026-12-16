// Demandes des clients : question, commande, réclamation, suggestion.

export type SupportType = "question" | "order" | "complaint" | "suggestion";
export type SupportStatus = "new" | "in_progress" | "resolved";
export type SupportAuthor = "customer" | "admin";

export const SUPPORT_TYPES: Record<
  SupportType,
  { label: string; hint: string; tint: string; needsOrder: boolean }
> = {
  question: {
    label: "Question",
    hint: "Un renseignement, un conseil…",
    tint: "bg-lavender",
    needsOrder: false,
  },
  order: {
    label: "Commande",
    hint: "Modifier ou suivre une commande",
    tint: "bg-vanilla",
    needsOrder: true,
  },
  complaint: {
    label: "Réclamation",
    hint: "Un souci avec une commande reçue",
    tint: "bg-rose",
    needsOrder: true,
  },
  suggestion: {
    label: "Suggestion",
    hint: "Une idée pour nous améliorer",
    tint: "bg-sage",
    needsOrder: false,
  },
};

export const SUPPORT_TYPE_ORDER: SupportType[] = [
  "question",
  "order",
  "complaint",
  "suggestion",
];

export const SUPPORT_STATUS: Record<
  SupportStatus,
  { label: string; adminLabel: string; badge: string }
> = {
  new: {
    label: "Envoyée",
    adminLabel: "Nouvelle",
    badge: "bg-accent/40 text-ink",
  },
  in_progress: {
    label: "En cours",
    adminLabel: "En cours",
    badge: "bg-vanilla text-ink",
  },
  resolved: {
    label: "Résolue",
    adminLabel: "Résolue",
    badge: "bg-sage text-ink",
  },
};

export const SUPPORT_BUCKET = "support-attachments";
export const SUPPORT_MAX_PHOTOS = 3;
export const SUPPORT_BODY_MAX = 2000;
export const SUPPORT_SUBJECT_MAX = 120;

export function isSupportType(value: string): value is SupportType {
  return Object.hasOwn(SUPPORT_TYPES, value);
}

export function isSupportStatus(value: string): value is SupportStatus {
  return Object.hasOwn(SUPPORT_STATUS, value);
}

export type SupportMessage = {
  id: string;
  author_role: SupportAuthor;
  body: string;
  attachments: string[];
  created_at: string;
};

export type ThreadMessage = SupportMessage & { photos: string[] };
