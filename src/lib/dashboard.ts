// Tableau de bord : périodes, découpage du temps et calcul des chiffres.
// Fuseau de la boutique : Africa/Porto-Novo, UTC+1 toute l'année.

const OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const PRESETS = [
  { key: "jour", label: "Aujourd'hui" },
  { key: "7j", label: "7 derniers jours" },
  { key: "30j", label: "30 derniers jours" },
  { key: "90j", label: "90 derniers jours" },
  { key: "annee", label: "Cette année" },
  { key: "12m", label: "12 derniers mois" },
] as const;

export type PresetKey = (typeof PRESETS)[number]["key"];
export const DEFAULT_PRESET: PresetKey = "30j";

export type Granularity = "hour" | "day" | "week" | "month";

export type DashboardRange = {
  preset: PresetKey | "custom";
  label: string;
  from: Date; // inclus (UTC)
  to: Date; // exclu (UTC)
  prevFrom: Date;
  prevTo: Date;
  fromDay: string; // AAAA-MM-JJ, heure de la boutique
  toDay: string; // dernier jour inclus
  granularity: Granularity;
};

// --- Dates « heure de la boutique » --------------------------------------

function localParts(date: Date) {
  const shifted = new Date(date.getTime() + OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    weekday: (shifted.getUTCDay() + 6) % 7, // 0 = lundi
  };
}

// Minuit (heure de la boutique) du jour donné, en UTC.
function localMidnight(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day) - OFFSET_MS);
}

export function dayKey(date: Date) {
  const { year, month, day } = localParts(date);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDay(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = localMidnight(y, m - 1, d);
  // Refuse les dates impossibles (31 février…).
  return dayKey(date) === value ? date : null;
}

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Porto-Novo",
});

function granularityFor(days: number): Granularity {
  if (days <= 1) return "hour";
  if (days <= 92) return "day";
  if (days <= 200) return "week";
  return "month";
}

// Lit la période dans l'adresse. Tout ce qui est invalide retombe sur 30 jours.
export function resolveRange(
  params: { periode?: string; du?: string; au?: string },
  now = new Date()
): DashboardRange {
  const today = localParts(now);
  const startToday = localMidnight(today.year, today.month, today.day);
  const endToday = new Date(startToday.getTime() + DAY_MS);

  let preset: DashboardRange["preset"] = DEFAULT_PRESET;
  let from: Date;
  let to = endToday;

  const customFrom = parseDay(params.du);
  const customTo = parseDay(params.au);

  if (
    customFrom &&
    customTo &&
    customFrom <= customTo &&
    customTo < endToday &&
    customTo.getTime() - customFrom.getTime() <= 3 * 366 * DAY_MS
  ) {
    preset = "custom";
    from = customFrom;
    to = new Date(customTo.getTime() + DAY_MS);
  } else {
    const key = PRESETS.some((item) => item.key === params.periode)
      ? (params.periode as PresetKey)
      : DEFAULT_PRESET;
    preset = key;
    switch (key) {
      case "jour":
        from = startToday;
        break;
      case "7j":
        from = new Date(startToday.getTime() - 6 * DAY_MS);
        break;
      case "90j":
        from = new Date(startToday.getTime() - 89 * DAY_MS);
        break;
      case "annee":
        from = localMidnight(today.year, 0, 1);
        break;
      case "12m":
        from = localMidnight(today.year, today.month - 11, 1);
        break;
      default:
        from = new Date(startToday.getTime() - 29 * DAY_MS);
    }
  }

  const span = to.getTime() - from.getTime();
  const days = Math.round(span / DAY_MS);
  const lastDay = new Date(to.getTime() - DAY_MS);
  const label =
    preset === "custom"
      ? days === 1
        ? longDay.format(from)
        : `${longDay.format(from)} – ${longDay.format(lastDay)}`
      : PRESETS.find((item) => item.key === preset)!.label;

  return {
    preset,
    label,
    from,
    to,
    prevFrom: new Date(from.getTime() - span),
    prevTo: from,
    fromDay: dayKey(from),
    toDay: dayKey(lastDay),
    granularity: granularityFor(days),
  };
}

// --- Découpage du temps ----------------------------------------------------

const hourLabel = (date: Date) => `${String(localParts(date).hour).padStart(2, "0")}h`;
const dayShort = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Porto-Novo",
});
const dayLong = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Porto-Novo",
});
const monthShort = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  year: "2-digit",
  timeZone: "Africa/Porto-Novo",
});
const monthLong = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "Africa/Porto-Novo",
});

type Bucket = { start: Date; end: Date; short: string; long: string };

function nextStart(date: Date, granularity: Granularity) {
  const p = localParts(date);
  switch (granularity) {
    case "hour":
      return new Date(date.getTime() + OFFSET_MS);
    case "day":
      return localMidnight(p.year, p.month, p.day + 1);
    case "week":
      return localMidnight(p.year, p.month, p.day + 7);
    case "month":
      return localMidnight(p.year, p.month + 1, 1);
  }
}

function buildBuckets(from: Date, to: Date, granularity: Granularity): Bucket[] {
  const buckets: Bucket[] = [];
  let start = from;
  while (start < to && buckets.length < 400) {
    const end = new Date(Math.min(nextStart(start, granularity).getTime(), to.getTime()));
    const last = new Date(end.getTime() - 1);
    let short: string;
    let long: string;
    switch (granularity) {
      case "hour":
        short = hourLabel(start);
        long = `${hourLabel(start)} – ${hourLabel(end)}`;
        break;
      case "day":
        short = dayShort.format(start);
        long = dayLong.format(start);
        break;
      case "week":
        short = dayShort.format(start);
        long = `Semaine du ${dayShort.format(start)} au ${dayShort.format(last)}`;
        break;
      case "month":
        short = monthShort.format(start);
        long = monthLong.format(start);
        break;
    }
    buckets.push({ start, end, short, long });
    start = end;
  }
  return buckets;
}

// Case qui contient cet instant (-1 si hors période).
function locate(buckets: Bucket[], date: Date) {
  const time = date.getTime();
  let low = 0;
  let high = buckets.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (time < buckets[mid].start.getTime()) high = mid - 1;
    else if (time >= buckets[mid].end.getTime()) low = mid + 1;
    else return mid;
  }
  return -1;
}

// --- Calcul ------------------------------------------------------------------

export type DashboardOrder = {
  id: string;
  user_id: string;
  status: string;
  total: number;
  fulfillment: string;
  paid_at: string | null;
  created_at: string;
  order_items: { product_name: string; quantity: number; line_total: number }[];
};

export type SalesPoint = {
  label: string;
  tooltip: string;
  revenue: number;
  orders: number;
  prevRevenue: number;
  prevOrders: number;
  prevTooltip: string;
};

export type Kpi = { value: number; previous: number };

export type DashboardStats = {
  revenue: Kpi;
  orders: Kpi;
  averageBasket: Kpi;
  customers: Kpi;
  series: SalesPoint[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  weekdays: { label: string; short: string; orders: number; revenue: number }[];
  fulfillment: { delivery: number; pickup: number };
  funnel: { paid: number; pending: number; cancelled: number };
};

// Une commande compte dans les ventes dès qu'elle est payée (et non annulée).
export function isSale(order: Pick<DashboardOrder, "status" | "paid_at">) {
  return order.paid_at !== null && order.status !== "cancelled";
}

const WEEKDAYS = [
  ["Lundi", "Lun"],
  ["Mardi", "Mar"],
  ["Mercredi", "Mer"],
  ["Jeudi", "Jeu"],
  ["Vendredi", "Ven"],
  ["Samedi", "Sam"],
  ["Dimanche", "Dim"],
] as const;

function summarize(orders: DashboardOrder[]) {
  const sales = orders.filter(isSale);
  const revenue = sales.reduce((sum, order) => sum + order.total, 0);
  return {
    sales,
    revenue,
    count: sales.length,
    basket: sales.length ? Math.round(revenue / sales.length) : 0,
    customers: new Set(sales.map((order) => order.user_id)).size,
  };
}

export function computeStats(
  range: DashboardRange,
  current: DashboardOrder[],
  previous: DashboardOrder[]
): DashboardStats {
  const now = summarize(current);
  const before = summarize(previous);

  // Série temporelle, alignée case par case sur la période précédente.
  const buckets = buildBuckets(range.from, range.to, range.granularity);
  const prevBuckets = buildBuckets(range.prevFrom, range.prevTo, range.granularity);
  const series: SalesPoint[] = buckets.map((bucket, index) => ({
    label: bucket.short,
    tooltip: bucket.long,
    revenue: 0,
    orders: 0,
    prevRevenue: 0,
    prevOrders: 0,
    prevTooltip: prevBuckets[index]?.long ?? "",
  }));

  for (const order of now.sales) {
    const index = locate(buckets, new Date(order.created_at));
    if (index < 0) continue;
    series[index].revenue += order.total;
    series[index].orders += 1;
  }

  for (const order of before.sales) {
    const index = locate(prevBuckets, new Date(order.created_at));
    if (index < 0 || index >= series.length) continue;
    series[index].prevRevenue += order.total;
    series[index].prevOrders += 1;
  }

  // Meilleures ventes
  const products = new Map<string, { quantity: number; revenue: number }>();
  for (const order of now.sales) {
    for (const item of order.order_items ?? []) {
      const entry = products.get(item.product_name) ?? { quantity: 0, revenue: 0 };
      entry.quantity += item.quantity;
      entry.revenue += item.line_total;
      products.set(item.product_name, entry);
    }
  }
  const topProducts = [...products.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 5);

  // Jours de la semaine
  const weekdays = WEEKDAYS.map(([label, short]) => ({
    label,
    short,
    orders: 0,
    revenue: 0,
  }));
  for (const order of now.sales) {
    const day = localParts(new Date(order.created_at)).weekday;
    weekdays[day].orders += 1;
    weekdays[day].revenue += order.total;
  }

  const fulfillment = { delivery: 0, pickup: 0 };
  for (const order of now.sales) {
    if (order.fulfillment === "pickup") fulfillment.pickup += 1;
    else fulfillment.delivery += 1;
  }

  const funnel = {
    paid: now.count,
    pending: current.filter((order) => order.status === "pending_payment").length,
    cancelled: current.filter((order) => order.status === "cancelled").length,
  };

  return {
    revenue: { value: now.revenue, previous: before.revenue },
    orders: { value: now.count, previous: before.count },
    averageBasket: { value: now.basket, previous: before.basket },
    customers: { value: now.customers, previous: before.customers },
    series,
    topProducts,
    weekdays,
    fulfillment,
    funnel,
  };
}
