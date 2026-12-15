import { ORDER_STATUS, type OrderStatus } from "@/lib/order-status";

// Paiement par Mobile Money : le client envoie l'argent, puis sa capture d'écran.

export type PaymentProofStatus = "none" | "submitted" | "rejected";
export type MomoOperator = "moov" | "mtn";

export const MOMO_OPERATORS: Record<
  MomoOperator,
  { label: string; tint: string }
> = {
  moov: { label: "Moov Money", tint: "bg-lavender" },
  mtn: { label: "MTN MoMo", tint: "bg-vanilla" },
};

export type MomoNumbers = {
  moov: string;
  mtn: string;
  accountName: string;
};

export const PAYMENT_PROOF_BUCKET = "payment-proofs";

export function isMomoOperator(value: string): value is MomoOperator {
  return value === "moov" || value === "mtn";
}

// Les numéros vides ne sont jamais affichés.
export function availableOperators(numbers: MomoNumbers): MomoOperator[] {
  return (["moov", "mtn"] as const).filter(
    (operator) => numbers[operator].trim() !== ""
  );
}

// Le statut affiché tient compte d'une capture en attente de vérification.
export function displayStatus(
  status: OrderStatus,
  proofStatus?: PaymentProofStatus | null
) {
  if (status === "pending_payment" && proofStatus === "submitted") {
    return { label: "Paiement à vérifier", badge: "bg-lavender text-ink" };
  }
  return ORDER_STATUS[status] ?? ORDER_STATUS.pending_payment;
}
