import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Package } from "lucide-react";
import { replyToSupportRequest } from "@/app/(shop)/aide/actions";
import { ReplyBox } from "@/components/support/reply-box";
import { SupportLive } from "@/components/support/support-live";
import { SupportThread } from "@/components/support/support-thread";
import {
  SUPPORT_STATUS,
  SUPPORT_TYPES,
  type SupportMessage,
  type SupportStatus,
  type SupportType,
} from "@/lib/support";
import { withPhotoLinks } from "@/lib/support.server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Ma demande",
  robots: { index: false, follow: false },
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RequestDetail = {
  id: string;
  request_number: number;
  user_id: string;
  type: SupportType;
  subject: string;
  status: SupportStatus;
  order_id: string | null;
  orders: { order_number: number } | null;
  support_messages: SupportMessage[];
};

export default async function MyRequestPage({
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
    redirect(`/connexion?next=${encodeURIComponent(`/compte/demandes/${id}`)}`);
  }

  const { data } = await supabase
    .from("support_requests")
    .select(
      "id, request_number, user_id, type, subject, status, order_id, orders(order_number), support_messages(id, author_role, body, attachments, created_at)"
    )
    .eq("id", id)
    .eq("user_id", user.id)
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
    <section className="px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
      <div className="mx-auto max-w-3xl">
        <SupportLive requestId={request.id} />
        <Link
          href="/compte/demandes"
          className="inline-flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Mes demandes
        </Link>

        <div className="mt-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-caps text-ink-soft">
                <span aria-hidden="true" className={`size-2 rounded-full ${type.tint}`} />
                {type.label} · n° {request.request_number}
              </p>
              <h1 className="mt-1 break-words font-display text-2xl text-ink sm:text-3xl">
                {request.subject}
              </h1>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
            >
              {status.label}
            </span>
          </div>
          {request.order_id && request.orders && (
            <Link
              href={`/commandes/${request.order_id}`}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-rose/50"
            >
              <Package className="size-4" aria-hidden="true" />
              Commande n° {request.orders.order_number}
            </Link>
          )}
        </div>

        <div className="mt-8">
          <SupportThread messages={thread} viewer="customer" customerName="" />
        </div>

        <div className="mt-8 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="mb-3 text-sm font-semibold text-ink">Répondre</h2>
          <ReplyBox
            requestId={request.id}
            userId={user.id}
            allowPhotos
            placeholder="Votre message…"
            hint={
              request.status === "resolved"
                ? "Cette demande est résolue. Si vous nous écrivez, elle sera rouverte."
                : undefined
            }
            send={replyToSupportRequest}
          />
        </div>
      </div>
    </section>
  );
}
