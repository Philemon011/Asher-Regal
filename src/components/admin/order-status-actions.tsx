"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  rejectPaymentProof,
  updateOrderStatus,
  type StatusActionState,
} from "@/app/(admin)/admin/commandes/actions";
import { NEXT_STATUS, type OrderStatus } from "@/lib/order-status";
import type { PaymentProofStatus } from "@/lib/payment";

function Spinner() {
  return (
    <LoaderCircle
      className="size-4 motion-safe:animate-spin"
      aria-hidden="true"
    />
  );
}

// Refus d'une capture : formulaire séparé, avec confirmation.
function RejectProof({ orderId }: { orderId: string }) {
  const [state, formAction, pending] = useActionState<
    StatusActionState,
    FormData
  >(rejectPaymentProof, null);
  const [confirm, setConfirm] = useState(false);

  if (!confirm) {
    return (
      <button
        type="button"
        onClick={() => setConfirm(true)}
        className="flex h-11 w-full items-center justify-center rounded-full border border-line text-sm font-medium text-ink transition-colors hover:bg-rose/60"
      >
        Refuser la capture
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-2xl border border-line bg-rose/30 p-4"
    >
      <input type="hidden" name="orderId" value={orderId} />
      <p className="text-sm text-ink">
        Refuser cette capture ? Le client verra un message et pourra en envoyer
        une nouvelle (il a de nouveau 24 h).
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70"
        >
          {pending && <Spinner />}
          Oui, refuser
        </button>
        <button
          type="button"
          onClick={() => setConfirm(false)}
          className="h-10 flex-1 rounded-full border border-line bg-surface text-sm font-medium text-ink"
        >
          Retour
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}

// À utiliser avec une key qui change avec le statut : l'état interne repart de zéro.
export function OrderStatusActions({
  orderId,
  status,
  proofStatus,
  dueLabel,
}: {
  orderId: string;
  status: OrderStatus;
  proofStatus: PaymentProofStatus;
  dueLabel: string;
}) {
  const [state, formAction, pending] = useActionState<
    StatusActionState,
    FormData
  >(updateOrderStatus, null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const awaitingPayment = status === "pending_payment";
  const proofToReview = awaitingPayment && proofStatus === "submitted";

  const { cancellable } = NEXT_STATUS[status];
  const primary = proofToReview
    ? { status: "paid" as const, label: "Confirmer le paiement" }
    : NEXT_STATUS[status].primary;

  if (!primary && !cancellable) {
    return (
      <p className="text-sm text-ink-soft">
        Cette commande est terminée : son statut ne peut plus changer.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {awaitingPayment && !proofToReview && (
        <p className="rounded-2xl bg-vanilla/80 p-4 text-sm text-ink">
          {proofStatus === "rejected"
            ? "Capture refusée. En attente d'une nouvelle capture du client"
            : "En attente de la capture de paiement du client"}
          , jusqu&apos;au {dueLabel}. Sans capture, la commande sera annulée
          automatiquement.
        </p>
      )}

      {proofToReview && (
        <p className="rounded-2xl bg-lavender/70 p-4 text-sm text-ink">
          <strong>Avant de confirmer</strong>, vérifiez sur votre téléphone Momo
          que le montant est bien arrivé. Une capture d&apos;écran peut être
          fausse.
        </p>
      )}

      <form action={formAction} className="space-y-3">
        <input type="hidden" name="orderId" value={orderId} />

        {primary && (
          <button
            type="submit"
            name="status"
            value={primary.status}
            disabled={pending}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-cocoa text-sm font-medium text-cream transition-transform motion-safe:active:scale-95 disabled:opacity-70"
          >
            {pending && <Spinner />}
            {primary.label}
          </button>
        )}

        {cancellable && confirmCancel && (
          <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-800">
              Confirmer l&apos;annulation ? Cette action est définitive. Si le
              client a déjà payé, le remboursement est à faire de votre côté.
            </p>
            <div className="flex gap-2">
              <button
                type="submit"
                name="status"
                value="cancelled"
                disabled={pending}
                className="h-10 flex-1 rounded-full bg-red-700 text-sm font-medium text-white transition-transform motion-safe:active:scale-95 disabled:opacity-70"
              >
                Oui, annuler
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="h-10 flex-1 rounded-full border border-line bg-surface text-sm font-medium text-ink"
              >
                Non, garder
              </button>
            </div>
          </div>
        )}

        {state?.error && (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}
      </form>

      {proofToReview && <RejectProof orderId={orderId} />}

      {cancellable && !confirmCancel && (
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="flex h-11 w-full items-center justify-center rounded-full border border-line text-sm font-medium text-ink transition-colors hover:bg-rose/60"
        >
          Annuler la commande
        </button>
      )}
    </div>
  );
}
