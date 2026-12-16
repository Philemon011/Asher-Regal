import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  SUPPORT_STATUS,
  SUPPORT_TYPES,
  SUPPORT_TYPE_ORDER,
  isSupportStatus,
  isSupportType,
  type SupportStatus,
  type SupportType,
} from "@/lib/support";

export const metadata: Metadata = { title: "Réclamations" };

const PAGE_SIZE = 20;
const STATUS_TABS: SupportStatus[] = ["new", "in_progress", "resolved"];

type RequestRow = {
  id: string;
  request_number: number;
  type: SupportType;
  subject: string;
  status: SupportStatus;
  customer_name: string;
  customer_email: string;
  last_message_at: string;
  last_message_by: "customer" | "admin";
  orders: { order_number: number } | null;
};

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Porto-Novo",
});

function hrefFor(params: {
  statut?: string | null;
  type?: string | null;
  page?: number;
}) {
  const search = new URLSearchParams();
  if (params.statut) search.set("statut", params.statut);
  if (params.type) search.set("type", params.type);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return query ? `/admin/reclamations?${query}` : "/admin/reclamations";
}

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; type?: string; page?: string }>;
}) {
  const params = await searchParams;

  // Par défaut : les demandes à traiter (nouvelles et en cours).
  const status =
    params.statut === "toutes"
      ? "toutes"
      : params.statut && isSupportStatus(params.statut)
        ? params.statut
        : null;
  const type = params.type && isSupportType(params.type) ? params.type : null;
  const pageValue = Number(params.page);
  const page =
    Number.isInteger(pageValue) && pageValue >= 1 && pageValue <= 10000
      ? pageValue
      : 1;

  const { supabase } = await requireAdmin("/admin/reclamations");

  const from = (page - 1) * PAGE_SIZE;
  let query = supabase
    .from("support_requests")
    .select(
      "id, request_number, type, subject, status, customer_name, customer_email, last_message_at, last_message_by, orders(order_number)",
      { count: "exact" }
    )
    .order("last_message_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (status === null) query = query.in("status", ["new", "in_progress"]);
  else if (status !== "toutes") query = query.eq("status", status);
  if (type) query = query.eq("type", type);

  const countFor = (key: SupportStatus) => {
    let q = supabase
      .from("support_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", key);
    if (type) q = q.eq("type", type);
    return q;
  };

  const [list, ...counts] = await Promise.all([
    query,
    ...STATUS_TABS.map(countFor),
  ]);

  if (list.error || counts.some((c) => c.error)) {
    console.error("Réclamations : lecture impossible :", list.error?.code);
    throw new Error("Réclamations indisponibles");
  }

  const rows = (list.data ?? []) as unknown as RequestRow[];
  const totalCount = list.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const countOf = Object.fromEntries(
    STATUS_TABS.map((key, index) => [key, counts[index].count ?? 0])
  ) as Record<SupportStatus, number>;

  const tabs: { key: string | null; label: string; count: number }[] = [
    { key: null, label: "À traiter", count: countOf.new + countOf.in_progress },
    ...STATUS_TABS.map((key) => ({
      key,
      label: SUPPORT_STATUS[key].adminLabel,
      count: countOf[key],
    })),
    {
      key: "toutes",
      label: "Toutes",
      count: countOf.new + countOf.in_progress + countOf.resolved,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Réclamations</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Questions, réclamations et suggestions des clients.
      </p>

      <nav
        aria-label="Filtrer par statut"
        className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {tabs.map((tab) => {
          const active = tab.key === status;
          return (
            <Link
              key={tab.label}
              href={hrefFor({ statut: tab.key, type })}
              aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "border-ink bg-cocoa text-cream"
                  : "border-line bg-surface text-ink hover:bg-rose/60"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  active ? "bg-cream/20" : "bg-line"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      <nav
        aria-label="Filtrer par type"
        className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {[null, ...SUPPORT_TYPE_ORDER].map((key) => {
          const active = key === type;
          return (
            <Link
              key={key ?? "all"}
              href={hrefFor({ statut: status, type: key })}
              aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? "bg-ink text-cream" : "bg-cream text-ink hover:bg-rose/60"
              }`}
            >
              {key && (
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${SUPPORT_TYPES[key].tint}`}
                />
              )}
              {key ? SUPPORT_TYPES[key].label : "Tous les types"}
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-3xl border border-line bg-surface p-10 text-center text-sm text-ink-soft">
          Aucune demande ici. 🎉
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {rows.map((row) => {
            const typeInfo = SUPPORT_TYPES[row.type];
            const statusInfo = SUPPORT_STATUS[row.status];
            const waiting =
              row.status !== "resolved" && row.last_message_by === "customer";
            return (
              <li key={row.id}>
                <Link
                  href={`/admin/reclamations/${row.id}`}
                  className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-cream/60 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                      <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-caps">
                        <span aria-hidden="true" className={`size-2 rounded-full ${typeInfo.tint}`} />
                        {typeInfo.label}
                      </span>
                      <span>n° {row.request_number}</span>
                      {row.orders && <span>· commande n° {row.orders.order_number}</span>}
                    </p>
                    <p className={`mt-1 truncate text-ink ${waiting ? "font-semibold" : ""}`}>
                      {row.subject}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {row.customer_name || row.customer_email || "Client"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${statusInfo.badge}`}
                    >
                      {statusInfo.adminLabel}
                    </span>
                    <span className="text-xs text-ink-soft">
                      {waiting ? "Attend votre réponse · " : ""}
                      {dateFormatter.format(new Date(row.last_message_at))}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="mt-6 flex items-center justify-between gap-4 text-sm"
        >
          {page > 1 ? (
            <Link
              href={hrefFor({ statut: status, type, page: page - 1 })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-4 py-2 text-ink hover:bg-rose/60"
            >
              <ChevronLeft className="size-4" aria-hidden="true" /> Précédente
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-soft">
            Page {page} / {pageCount}
          </span>
          {page < pageCount ? (
            <Link
              href={hrefFor({ statut: status, type, page: page + 1 })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-4 py-2 text-ink hover:bg-rose/60"
            >
              Suivante <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
