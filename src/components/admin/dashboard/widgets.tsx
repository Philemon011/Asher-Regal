import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { DashboardStats, Kpi } from "@/lib/dashboard";

const COLORS = { current: "#56751c", second: "#cf7d3c" };
const plain = new Intl.NumberFormat("fr-FR");

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl border border-line bg-surface p-5 sm:p-6 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

// --- Évolution par rapport à la période précédente -----------------------

export function Delta({ kpi }: { kpi: Kpi }) {
  if (kpi.previous === 0) {
    return kpi.value === 0 ? (
      <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
        <Minus className="size-3.5" aria-hidden="true" /> Stable
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-sage px-2 py-0.5 text-xs font-semibold text-olive">
        <ArrowUpRight className="size-3.5" aria-hidden="true" /> Nouveau
      </span>
    );
  }
  const change = Math.round(((kpi.value - kpi.previous) / kpi.previous) * 100);
  if (change === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
        <Minus className="size-3.5" aria-hidden="true" /> Stable
      </span>
    );
  }
  const up = change > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
        up ? "bg-sage text-olive" : "bg-red-100 text-red-800"
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {up ? "+" : "−"}
      {Math.abs(change)} %
      <span className="sr-only">par rapport à la période précédente</span>
    </span>
  );
}

export function KpiTile({
  label,
  kpi,
  value,
  unit,
  previousDisplay,
  icon: Icon,
  hero = false,
}: {
  label: string;
  kpi: Kpi;
  value: string;
  unit?: string;
  previousDisplay: string;
  icon: LucideIcon;
  hero?: boolean;
}) {
  // La taille du montant suit la largeur de la carte (requête de conteneur) :
  // il ne déborde jamais, du téléphone au grand écran.
  return (
    <div
      className={`@container flex min-w-0 flex-col rounded-3xl border p-5 sm:p-6 ${
        hero ? "border-olive/30 bg-sage/45" : "border-line bg-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium text-ink-soft">{label}</p>
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-xl text-ink ${
            hero ? "bg-surface" : "bg-cream"
          }`}
        >
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-ink">
        <span className="whitespace-nowrap text-[clamp(1.5rem,13cqi,2.25rem)] font-semibold leading-none tracking-tight">
          {value}
        </span>
        {unit && (
          <span className="text-[clamp(0.75rem,5cqi,0.95rem)] font-semibold text-ink-soft">
            {unit}
          </span>
        )}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4">
        <Delta kpi={kpi} />
        <span className="text-xs text-ink-soft">contre {previousDisplay}</span>
      </div>
    </div>
  );
}

// Montant sans l'unité, avec espaces insécables : 1 250 000
export function formatAmount(amount: number) {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
}

// --- Meilleures ventes : barres horizontales -------------------------------

export function TopProducts({ products }: { products: DashboardStats["topProducts"] }) {
  if (products.length === 0) {
    return <Empty>Aucune vente sur la période.</Empty>;
  }
  const max = Math.max(...products.map((product) => product.revenue));
  return (
    <ol className="space-y-4">
      {products.map((product, index) => (
        <li key={product.name} className="group">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="w-4 shrink-0 text-xs font-semibold tabular-nums text-ink-soft">
                {index + 1}
              </span>
              <span className="truncate font-medium text-ink">{product.name}</span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-semibold text-ink">
              {formatPrice(product.revenue)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3 pl-6">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream">
              <div
                className="h-full rounded-full transition-[filter] group-hover:brightness-110"
                style={{
                  width: `${Math.max(2, (product.revenue / max) * 100)}%`,
                  background: COLORS.current,
                }}
              />
            </div>
            <span className="w-16 shrink-0 text-right text-xs tabular-nums text-ink-soft">
              {product.quantity} vendu{product.quantity > 1 ? "s" : ""}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}

// --- Jours forts : colonnes avec info-bulle --------------------------------

export function WeekdayChart({ days }: { days: DashboardStats["weekdays"] }) {
  const max = Math.max(0, ...days.map((day) => day.orders));
  if (max === 0) return <Empty>Pas encore assez de commandes.</Empty>;
  const best = days.reduce((a, b) => (b.orders > a.orders ? b : a));

  return (
    <div>
      <div className="flex h-40 items-end justify-between gap-2 border-b border-line">
        {days.map((day) => {
          const height = (day.orders / max) * 100;
          return (
            <div
              key={day.label}
              tabIndex={0}
              aria-label={`${day.label} : ${day.orders} commande${day.orders > 1 ? "s" : ""}, ${formatPrice(day.revenue)}`}
              className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none"
            >
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-left shadow-[0_12px_30px_-16px_rgba(57,62,40,0.5)] group-hover:block group-focus-visible:block">
                <span className="block text-sm font-semibold text-ink">
                  {day.orders} commande{day.orders > 1 ? "s" : ""}
                </span>
                <span className="block text-xs text-ink-soft">
                  {day.label} · {formatPrice(day.revenue)}
                </span>
              </span>
              {day.orders > 0 && (
                <span className="mb-1 text-[11px] font-semibold tabular-nums text-ink">
                  {day.orders}
                </span>
              )}
              <span
                className="w-full max-w-6 rounded-t-[4px] transition-[filter] group-hover:brightness-110 group-focus-visible:brightness-110"
                style={{
                  height: day.orders ? `calc(${height}% - 18px)` : 0,
                  minHeight: day.orders ? 4 : 0,
                  background: day === best ? COLORS.current : "#b9c39b",
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between gap-2">
        {days.map((day) => (
          <span key={day.label} className="flex-1 text-center text-[11px] text-ink-soft">
            {day.short}
          </span>
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        Le <strong className="font-semibold text-ink">{best.label.toLowerCase()}</strong>{" "}
        est votre meilleur jour.
      </p>
    </div>
  );
}

// --- Livraison / retrait : barre segmentée --------------------------------

export function FulfillmentSplit({
  split,
  funnel,
}: {
  split: DashboardStats["fulfillment"];
  funnel: DashboardStats["funnel"];
}) {
  const total = split.delivery + split.pickup;
  const parts = [
    { key: "delivery", label: "Livraison", value: split.delivery, color: COLORS.current, text: "#fff" },
    { key: "pickup", label: "Retrait en boutique", value: split.pickup, color: COLORS.second, text: "#2b2b1f" },
  ];
  const created = funnel.paid + funnel.pending + funnel.cancelled;
  const rate = created ? Math.round((funnel.paid / created) * 100) : 0;

  return (
    <div>
      {total === 0 ? (
        <Empty>Aucune commande payée sur la période.</Empty>
      ) : (
        <>
          <div
            role="img"
            aria-label={parts
              .map((part) => `${part.label} : ${part.value} (${Math.round((part.value / total) * 100)} %)`)
              .join(", ")}
            className="flex h-7 gap-0.5 overflow-hidden"
          >
            {parts.map((part) => {
              const share = Math.round((part.value / total) * 100);
              if (part.value === 0) return null;
              return (
                <div
                  key={part.key}
                  title={`${part.label} : ${part.value} (${share} %)`}
                  className="flex items-center rounded-[4px] px-2 text-xs font-semibold"
                  style={{ width: `${(part.value / total) * 100}%`, background: part.color, color: part.text }}
                >
                  {share >= 14 ? `${share} %` : ""}
                </div>
              );
            })}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {parts.map((part) => (
              <li key={part.key} className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-ink">
                  <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: part.color }} />
                  {part.label}
                </span>
                <span className="font-semibold tabular-nums text-ink">{part.value}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <p className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
          Commandes passées
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Payées", value: funnel.paid },
            { label: "En attente", value: funnel.pending },
            { label: "Annulées", value: funnel.cancelled },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-cream/70 px-2 py-3">
              <dd className="text-lg font-semibold text-ink">{plain.format(item.value)}</dd>
              <dt className="text-[11px] text-ink-soft">{item.label}</dt>
            </div>
          ))}
        </dl>
        {created > 0 && (
          <p className="mt-3 text-xs text-ink-soft">
            <strong className="font-semibold text-ink">{rate} %</strong> des commandes passées ont été payées.
          </p>
        )}
      </div>
    </div>
  );
}

// --- À faire maintenant -----------------------------------------------------

export function TodoItem({
  href,
  label,
  count,
  icon: Icon,
  tint,
  urgent = false,
}: {
  href: string;
  label: string;
  count: number;
  icon: LucideIcon;
  tint: string;
  urgent?: boolean;
}) {
  const hot = urgent && count > 0;
  return (
    <Link
      href={href}
      className={`group flex items-center gap-3 rounded-2xl border p-3.5 transition-colors ${
        hot ? "border-accent/60 bg-peach/60 hover:bg-peach" : "border-line bg-surface hover:bg-rose/30"
      }`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-ink ${tint}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xl font-semibold leading-none text-ink">{count}</span>
        <span className="mt-1 block truncate text-xs text-ink-soft">{label}</span>
      </span>
      <ArrowRight
        className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-soft">
      {children}
    </p>
  );
}
