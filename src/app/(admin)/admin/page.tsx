import type { Metadata } from "next";
import Link from "next/link";
import {
  Banknote,
  ChefHat,
  LifeBuoy,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  ShoppingBasket,
  Users,
  Wallet,
} from "lucide-react";
import { PeriodFilter } from "@/components/admin/dashboard/period-filter";
import { SalesChart } from "@/components/admin/dashboard/sales-chart";
import {
  Card,
  FulfillmentSplit,
  KpiTile,
  TodoItem,
  TopProducts,
  formatAmount,
  WeekdayChart,
} from "@/components/admin/dashboard/widgets";
import { requireAdmin } from "@/lib/auth/require-admin";
import { formatPrice } from "@/lib/catalog";
import {
  computeStats,
  dayKey,
  resolveRange,
  type DashboardOrder,
} from "@/lib/dashboard";
import type { OrderStatus } from "@/lib/order-status";
import { displayStatus, type PaymentProofStatus } from "@/lib/payment";

export const metadata: Metadata = { title: "Tableau de bord" };

type Supabase = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

type LatestOrder = {
  id: string;
  order_number: number;
  status: OrderStatus;
  payment_proof_status: PaymentProofStatus;
  total: number;
  first_name: string;
  last_name: string;
  created_at: string;
};

const plain = new Intl.NumberFormat("fr-FR");

const headerDay = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Porto-Novo",
});

const shortDateTime = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Porto-Novo",
});

const ORDER_COLUMNS =
  "id, user_id, status, total, fulfillment, paid_at, created_at, order_items(product_name, quantity, line_total)";

// Toutes les commandes de l'intervalle, par paquets de 1000 (limite de l'API).
async function ordersBetween(supabase: Supabase, from: Date, to: Date) {
  const rows: DashboardOrder[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .gte("created_at", from.toISOString())
      .lt("created_at", to.toISOString())
      .order("created_at", { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as DashboardOrder[]));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

function countOrders(supabase: Supabase, status: OrderStatus) {
  return supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("status", status);
}

// L'heure courante vient d'ici, et non du rendu lui-même.
function currentTime() {
  return new Date();
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; du?: string; au?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireAdmin("/admin");

  const now = currentTime();
  const range = resolveRange(params, now);

  const [orders, toVerify, toPrepare, preparing, ready, support, latest] = await Promise.all([
    Promise.all([
      ordersBetween(supabase, range.from, range.to),
      ordersBetween(supabase, range.prevFrom, range.prevTo),
    ]).catch((error: { code?: string }) => {
      console.error("Tableau de bord : commandes illisibles :", error?.code);
      throw new Error("Tableau de bord indisponible");
    }),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_payment")
      .eq("payment_proof_status", "submitted"),
    countOrders(supabase, "paid"),
    countOrders(supabase, "preparing"),
    countOrders(supabase, "ready"),
    supabase
      .from("support_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("orders")
      .select(
        "id, order_number, status, payment_proof_status, total, first_name, last_name, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(6),
  ]);
  const [current, previous] = orders;

  const failure = [toVerify, toPrepare, preparing, ready, support, latest].find(
    (result) => result.error
  );
  if (failure?.error) {
    console.error("Tableau de bord : lecture impossible :", failure.error.code);
    throw new Error("Tableau de bord indisponible");
  }

  const stats = computeStats(range, current, previous);
  const latestOrders = (latest.data ?? []) as LatestOrder[];
  const countLabel = (value: number, word: string) =>
    `${plain.format(value)} ${word}${value > 1 ? "s" : ""}`;

  return (
    <div className="mx-auto max-w-[90rem]">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft first-letter:uppercase">
            {headerDay.format(now)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Tableau de bord
          </h1>
        </div>
        <Link
          href="/admin/commandes"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-rose/40"
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          Toutes les commandes
        </Link>
      </div>

      {/* À faire maintenant : indépendant de la période */}
      <section aria-labelledby="todo-title" className="mt-7">
        <h2
          id="todo-title"
          className="text-xs font-semibold uppercase tracking-caps text-ink-soft"
        >
          À faire maintenant
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          <TodoItem
            href="/admin/commandes?statut=pending_payment"
            label="Paiements à vérifier"
            count={toVerify.count ?? 0}
            icon={ReceiptText}
            tint="bg-lavender"
            urgent
          />
          <TodoItem
            href="/admin/commandes?statut=paid"
            label="Payées, à préparer"
            count={toPrepare.count ?? 0}
            icon={Wallet}
            tint="bg-sage"
            urgent
          />
          <TodoItem
            href="/admin/commandes?statut=preparing"
            label="En préparation"
            count={preparing.count ?? 0}
            icon={ChefHat}
            tint="bg-peach"
          />
          <TodoItem
            href="/admin/commandes?statut=ready"
            label="Prêtes à remettre"
            count={ready.count ?? 0}
            icon={PackageCheck}
            tint="bg-vanilla"
          />
          <TodoItem
            href="/admin/reclamations?statut=new"
            label="Nouvelles demandes clients"
            count={support.count ?? 0}
            icon={LifeBuoy}
            tint="bg-rose"
            urgent
          />
        </div>
      </section>

      {/* Activité sur la période choisie */}
      <section aria-labelledby="activity-title" className="mt-10">
        <h2
          id="activity-title"
          className="mb-3 text-xs font-semibold uppercase tracking-caps text-ink-soft"
        >
          Activité
        </h2>

        <PeriodFilter
          key={`${range.fromDay}-${range.toDay}`}
          range={range}
          today={dayKey(now)}
        >
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              hero
              label="Chiffre d'affaires"
              kpi={stats.revenue}
              value={formatAmount(stats.revenue.value)}
              unit="FCFA"
              previousDisplay={formatPrice(stats.revenue.previous)}
              icon={Banknote}
            />
            <KpiTile
              label="Commandes payées"
              kpi={stats.orders}
              value={plain.format(stats.orders.value)}
              previousDisplay={plain.format(stats.orders.previous)}
              icon={ShoppingBasket}
            />
            <KpiTile
              label="Panier moyen"
              kpi={stats.averageBasket}
              value={formatAmount(stats.averageBasket.value)}
              unit="FCFA"
              previousDisplay={formatPrice(stats.averageBasket.previous)}
              icon={Wallet}
            />
            <KpiTile
              label="Clients"
              kpi={stats.customers}
              value={plain.format(stats.customers.value)}
              previousDisplay={plain.format(stats.customers.previous)}
              icon={Users}
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6 xl:col-span-2">
              <SalesChart series={stats.series} />
            </section>
            <Card title="Réception des commandes" subtitle="Commandes payées sur la période">
              <FulfillmentSplit split={stats.fulfillment} funnel={stats.funnel} />
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Card title="Meilleures ventes" subtitle="Classées par chiffre d'affaires">
              <TopProducts products={stats.topProducts} />
            </Card>
            <Card title="Jours forts" subtitle="Commandes payées par jour de la semaine">
              <WeekdayChart days={stats.weekdays} />
            </Card>
            <Card
              title="Dernières commandes"
              subtitle="Toutes périodes confondues"
              className="lg:col-span-2 xl:col-span-1"
              action={
                <Link
                  href="/admin/commandes"
                  className="shrink-0 text-sm font-medium text-ink underline underline-offset-4"
                >
                  Voir tout
                </Link>
              }
            >
              {latestOrders.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-soft">
                  Aucune commande pour l&apos;instant.
                </p>
              ) : (
                <ul className="-mx-2 divide-y divide-line">
                  {latestOrders.map((order) => {
                    const status = displayStatus(order.status, order.payment_proof_status);
                    return (
                      <li key={order.id}>
                        <Link
                          href={`/admin/commandes/${order.id}`}
                          className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-rose/30"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink">
                              N° {order.order_number} · {order.first_name} {order.last_name}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                              {shortDateTime.format(new Date(order.created_at))}
                              <span
                                className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold text-ink ${status.badge}`}
                              >
                                {status.label}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-ink">
                            {formatPrice(order.total)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <p className="mt-4 text-xs text-ink-soft">
            Ventes = commandes payées et non annulées, datées du jour de la commande.{" "}
            {countLabel(stats.funnel.pending, "commande")} en attente de paiement sur la période.
          </p>
        </PeriodFilter>
      </section>
    </div>
  );
}
