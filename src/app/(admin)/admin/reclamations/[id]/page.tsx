import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Package, Phone, User } from "lucide-react";
import { adminReply } from "@/app/(admin)/admin/reclamations/actions";
import { SupportStatusButton } from "@/components/admin/support-status-button";
import { ReplyBox } from "@/components/support/reply-box";
import { SupportLive } from "@/components/support/support-live";
import { SupportThread } from "@/components/support/support-thread";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  SUPPORT_STATUS,
  SUPPORT_TYPES,
  type SupportMessage,
  type SupportStatus,
  type SupportType,
} from "@/lib/support";
import { withPhotoLinks } from "@/lib/support.server";

export const metadata: Metadata = { title: "Réclamation" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RequestDetail = {
  id: string;
  request_number: number;
  user_id: string;
  type: SupportType;
  subject: string;
  status: SupportStatus;
  customer_name: string;
  customer_email: string;
  contact_phone: string;
  order_id: string | null;
  orders: { order_number: number } | null;
  support_messages: SupportMessage[];
};

export default async function AdminSupportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const { supabase, user } = await requireAdmin(`/admin/reclamations/${id}`);

  const { data } = await supabase
    .from("support_requests")
    .select(
      "id, request_number, user_id, type, subject, status, customer_name, customer_email, contact_phone, order_id, orders(order_number), support_messages(id, author_role, body, attachments, created_at)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  const request = data as unknown as RequestDetail;
  const messages = [...request.support_messages].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  );
  const thread = await withPhotoLinks(supabase, messages);
  const status = SUPPORT_STATUS[request.status];
  const type = SUPPORT_TYPES[request.type];

  return (
    <div className="mx-auto max-w-3xl">
      <SupportLive requestId={request.id} />
      <Link
        href="/admin/reclamations"
        className="inline-flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Réclamations
      </Link>

      <div className="mt-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-caps text-ink-soft">
              <span aria-hidden="true" className={`size-2 rounded-full ${type.tint}`} />
              {type.label} · n° {request.request_number}
            </p>
            <h1 className="mt-1 break-words text-2xl font-semibold text-ink">
              {request.subject}
            </h1>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
          >
            {status.adminLabel}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link
            href={`/admin/clients/${request.user_id}`}
            className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-ink transition-colors hover:bg-rose/50"
          >
            <User className="size-4" aria-hidden="true" />
            {request.customer_name || "Client"}
          </Link>
          {request.customer_email && (
            <a
              href={`mailto:${request.customer_email}`}
              className="inline-flex max-w-full items-center gap-2 rounded-full bg-cream px-4 py-2 text-ink transition-colors hover:bg-rose/50"
            >
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{request.customer_email}</span>
            </a>
          )}
          {request.contact_phone && (
            <a
              href={`tel:${request.contact_phone}`}
              className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-ink transition-colors hover:bg-rose/50"
            >
              <Phone className="size-4" aria-hidden="true" />
              {request.contact_phone}
            </a>
          )}
          {request.order_id && request.orders && (
            <Link
              href={`/admin/commandes/${request.order_id}`}
              className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-ink transition-colors hover:bg-rose/50"
            >
              <Package className="size-4" aria-hidden="true" />
              Commande n° {request.orders.order_number}
            </Link>
          )}
        </div>
      </div>

      <div className="mt-8">
        <SupportThread
          messages={thread}
          viewer="admin"
          customerName={request.customer_name}
        />
      </div>

      <div className="mt-8 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="mb-3 text-sm font-semibold text-ink">Répondre au client</h2>
        <ReplyBox
          requestId={request.id}
          userId={user.id}
          allowPhotos={false}
          placeholder="Votre réponse…"
          hint="Le client est prévenu par une notification."
          send={adminReply}
        />
        <div className="mt-5 border-t border-line pt-5">
          <SupportStatusButton
            key={request.status}
            requestId={request.id}
            status={request.status}
          />
        </div>
      </div>
    </div>
  );
}
