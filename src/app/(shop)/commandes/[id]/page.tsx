import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BadgeCheck, CircleCheck, Hourglass } from "lucide-react";
import { CheckoutProgress } from "@/components/shop/checkout-progress";
import { formatPrice } from "@/lib/catalog";
import type { OrderStatus } from "@/lib/order-status";
import { MomoPayment } from "@/components/shop/momo-payment";
import {
  MOMO_OPERATORS,
  PAYMENT_PROOF_BUCKET,
  availableOperators,
  displayStatus,
  type MomoOperator,
  type PaymentProofStatus,
} from "@/lib/payment";
import { getMomoNumbers } from "@/lib/payment.server";
import { GuestSaveBanner } from "@/components/auth/guest-save-banner";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Votre commande",
  robots: { index: false, follow: false },
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type OrderRow = {
  id: string;
  order_number: number;
  status: OrderStatus;
  first_name: string;
  last_name: string;
  phone: string;
  address: string;
  notes: string;
  is_gift: boolean;
  gift_message: string;
  scheduled_for: string | null;
  subtotal: number;
  discount: number;
  fulfillment: "delivery" | "pickup";
  delivery_zone_name: string | null;
  delivery_fee_due: number;
  total: number;
  payment_due_at: string;
  payment_proof_status: PaymentProofStatus;
  payment_proof_path: string | null;
  payment_method: MomoOperator | null;
  order_items: {
    product_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
};

const whenFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Africa/Porto-Novo",
});

// Cette page est rendue à chaque visite : l'heure courante est celle de la requête.
function isPast(iso: string) {
  return new Date(iso).getTime() <= Date.now();
}

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/connexion?next=${encodeURIComponent(`/commandes/${id}`)}`);
  }

  // Les règles RLS ne renvoient que les commandes du client connecté (ou toutes pour l'admin).
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, first_name, last_name, phone, address, notes, is_gift, gift_message, scheduled_for, subtotal, discount, total, fulfillment, delivery_zone_name, delivery_fee_due, payment_due_at, payment_proof_status, payment_proof_path, payment_method, order_items(product_name, unit_price, quantity, line_total)"
    )
    .eq("id", id)
    .maybeSingle();

  // Introuvable ou appartenant à quelqu'un d'autre : même réponse (404).
  if (!data) notFound();

  const order = data as OrderRow;
  const status = displayStatus(order.status, order.payment_proof_status);

  const awaitingPayment = order.status === "pending_payment";
  const proofSent = awaitingPayment && order.payment_proof_status === "submitted";
  const canPay = awaitingPayment && !proofSent && !isPast(order.payment_due_at);

  const numbers = canPay ? await getMomoNumbers(supabase) : null;

  let proofUrl: string | null = null;
  if (proofSent && order.payment_proof_path) {
    const { data: signed } = await supabase.storage
      .from(PAYMENT_PROOF_BUCKET)
      .createSignedUrl(order.payment_proof_path, 60 * 10);
    proofUrl = signed?.signedUrl ?? null;
  }

  return (
    <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <CheckoutProgress current={4} />

        <div className="mt-10 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-sage text-ink">
            <BadgeCheck className="size-8" aria-hidden="true" />
          </div>
          <h1 className="mt-6 font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
            Commande enregistrée
          </h1>
          <p className="mx-auto mt-4 max-w-md text-ink-soft">
            Merci {order.first_name} ! Votre commande n° {order.order_number} est
            bien enregistrée.
          </p>
        </div>

        {user.is_anonymous && <GuestSaveBanner orderNumber={order.order_number} />}

        <div className="mt-10 rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-ink">
              Commande n° {order.order_number}
            </h2>
            <span
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${status.badge}`}
            >
              {status.label}
            </span>
          </div>

          <ul className="mt-6 divide-y divide-line">
            {order.order_items.map((item) => (
              <li
                key={item.product_name}
                className="flex items-start justify-between gap-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-ink">{item.product_name}</p>
                  <p className="text-xs text-ink-soft">
                    {item.quantity} × {formatPrice(item.unit_price)}
                  </p>
                </div>
                <p className="whitespace-nowrap font-semibold text-ink">
                  {formatPrice(item.line_total)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            {order.discount > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Réduction</dt>
                <dd className="whitespace-nowrap text-ink">
                  − {formatPrice(order.discount)}
                </dd>
              </div>
            )}
           
            <div className="flex items-end justify-between gap-4">
              <dt className="text-ink-soft">Total</dt>
              <dd className="whitespace-nowrap font-display text-3xl text-ink">
                {formatPrice(order.total)}
              </dd>
            </div>
          </dl>

          <dl className="mt-6 grid gap-4 border-t border-line pt-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                Au nom de
              </dt>
              <dd className="mt-1 text-ink">
                {order.first_name} {order.last_name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                Téléphone
              </dt>
              <dd className="mt-1 text-ink">{order.phone}</dd>
            </div>
                        <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                {order.fulfillment === "pickup" ? "Réception" : "Adresse"}
              </dt>
              <dd className="mt-1 whitespace-pre-line text-ink">
                {order.fulfillment === "pickup"
                  ? "Retrait sur place"
                  : order.address}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                Quand
              </dt>
              <dd className="mt-1 text-ink first-letter:uppercase">
                {order.scheduled_for
                  ? whenFormatter.format(new Date(order.scheduled_for))
                  : "Dès que possible"}
              </dd>
            </div>
            {order.is_gift && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                  Message sur le gâteau
                </dt>
                <dd className="mt-1 whitespace-pre-line text-ink">
                  {order.gift_message}
                </dd>
              </div>
            )}
            {order.notes && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                  Notes
                </dt>
                <dd className="mt-1 whitespace-pre-line text-ink">
                  {order.notes}
                </dd>
              </div>
            )}
          </dl>

                    {order.fulfillment === "delivery" && order.delivery_fee_due > 0 && (
            <p className="mt-6 rounded-2xl bg-lavender/60 p-4 text-sm text-ink">
              Livraison ({order.delivery_zone_name}) :{" "}
              <strong>{formatPrice(order.delivery_fee_due)}</strong> à remettre
              en espèces au livreur. Ce prix n&apos;est pas inclus dans le
              total ci-dessus.
            </p>
          )}
        </div>

        {canPay && numbers && availableOperators(numbers).length > 0 && (
          <MomoPayment
            orderId={order.id}
            userId={user.id}
            orderNumber={order.order_number}
            amount={formatPrice(order.total)}
            dueLabel={whenFormatter.format(new Date(order.payment_due_at))}
            numbers={availableOperators(numbers).map((operator) => ({
              operator,
              number: numbers[operator],
            }))}
            accountName={numbers.accountName}
            rejected={order.payment_proof_status === "rejected"}
          />
        )}

        {canPay && numbers && availableOperators(numbers).length === 0 && (
          <div className="mt-6 rounded-3xl bg-vanilla/80 p-6 text-center text-sm text-ink">
            Le paiement n&apos;est pas disponible pour le moment. Votre
            commande est bien conservée : contactez-nous pour la régler.
          </div>
        )}

        {awaitingPayment && !proofSent && !canPay && (
          <div className="mt-6 rounded-3xl bg-rose/70 p-6 text-center text-sm text-ink">
            Le délai de paiement de cette commande est dépassé. Elle va être
            annulée automatiquement.
          </div>
        )}

        {proofSent && (
          <div className="mt-6 rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-lavender text-ink">
                <Hourglass className="size-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-2xl text-ink">
                  Capture reçue, merci !
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Nous vérifions votre dépôt
                  {order.payment_method
                    ? ` ${MOMO_OPERATORS[order.payment_method].label}`
                    : ""}
                  . Votre commande passera à « Payée » dès que c&apos;est fait.
                </p>
              </div>
            </div>
            {proofUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire
              <img
                src={proofUrl}
                alt="Votre capture de paiement"
                className="mt-5 max-h-72 rounded-2xl border border-line object-contain"
              />
            )}
          </div>
        )}

        {!awaitingPayment && order.status !== "cancelled" && (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-3xl bg-sage/70 p-5 text-sm font-medium text-ink">
            <CircleCheck className="size-5" aria-hidden="true" />
            Paiement confirmé. Merci !
          </div>
        )}

                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/compte/commandes"
            className="inline-flex h-12 items-center rounded-full border-2 border-ink bg-cocoa px-8 font-display text-sm uppercase tracking-caps text-cream transition-transform motion-safe:active:scale-95"
          >
            Mes commandes
          </Link>
          <Link
            href="/commander"
            className="inline-flex h-12 items-center rounded-full border-2 border-ink px-8 font-display text-sm uppercase tracking-caps text-ink transition-colors hover:bg-rose/60"
          >
            Retour aux gâteaux
          </Link>
        </div>

        <p className="mt-6 text-center text-sm text-ink-soft">
          Un souci avec cette commande ?{" "}
          <Link
            href={`/aide?type=complaint&commande=${order.id}`}
            className="font-medium text-ink underline underline-offset-4"
          >
            Écrivez-nous
          </Link>
        </p>

      </div>
    </section>
  );
}