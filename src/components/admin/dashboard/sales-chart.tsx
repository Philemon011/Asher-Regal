"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatPrice } from "@/lib/catalog";
import type { SalesPoint } from "@/lib/dashboard";

// Couleurs des tracés, vérifiées (daltonisme, contraste) sur le fond du site.
export const CHART = {
  current: "#56751c",
  previous: "#aeb196",
  grid: "#e7e9d5",
  surface: "#fafbf1",
};

type Metric = "revenue" | "orders";

const METRICS: { key: Metric; label: string }[] = [
  { key: "revenue", label: "Chiffre d'affaires" },
  { key: "orders", label: "Commandes" },
];

const compact = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const plain = new Intl.NumberFormat("fr-FR");

const HEIGHT = 300;
const MARGIN = { top: 16, right: 16, bottom: 32, left: 52 };

// Graduations « rondes » : 0, 25 k, 50 k…
function niceScale(max: number) {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const finalStep = Math.max(step, max < 4 ? 1 : step);
  const top = Math.ceil(max / finalStep) * finalStep;
  const ticks: number[] = [];
  for (let value = 0; value <= top + finalStep / 2; value += finalStep) ticks.push(value);
  return { top, ticks };
}

// Courbe douce « monotone » : elle passe par chaque point sans jamais
// dépasser les valeurs réelles (pas de creux sous zéro, pas de faux pic).
function smoothPath(points: [number, number][]) {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;

  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1][0] - points[i][0];
    slopes.push(dx === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx);
  }

  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    const a = slopes[i - 1];
    const b = slopes[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });

  let path = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < n - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const third = (x1 - x0) / 3;
    path += `C${x0 + third},${y0 + tangents[i] * third} ${x1 - third},${y1 - tangents[i + 1] * third} ${x1},${y1}`;
  }
  return path;
}

function valueOf(point: SalesPoint, metric: Metric, previous = false) {
  if (metric === "revenue") return previous ? point.prevRevenue : point.revenue;
  return previous ? point.prevOrders : point.orders;
}

function format(value: number, metric: Metric) {
  return metric === "revenue"
    ? formatPrice(value)
    : `${plain.format(value)} commande${value > 1 ? "s" : ""}`;
}

export function SalesChart({ series }: { series: SalesPoint[] }) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const count = series.length;
  const values = series.map((point) => valueOf(point, metric));
  const previousValues = series.map((point) => valueOf(point, metric, true));
  const { top, ticks } = niceScale(Math.max(0, ...values, ...previousValues));

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const step = count > 1 ? plotWidth / (count - 1) : 0;
  const x = (index: number) => MARGIN.left + (count > 1 ? index * step : plotWidth / 2);
  const y = (value: number) => MARGIN.top + plotHeight - (value / top) * plotHeight;

  const line = (list: number[]) =>
    smoothPath(list.map((value, index) => [x(index), y(value)]));
  const currentPath = line(values);
  const previousPath = line(previousValues);
  const areaPath = count
    ? `${currentPath}L${x(count - 1)},${y(0)}L${x(0)},${y(0)}Z`
    : "";

  // Environ 6 étiquettes au maximum sur l'axe horizontal.
  const labelEvery = Math.max(1, Math.ceil(count / Math.max(2, Math.floor(plotWidth / 90))));

  function pick(clientX: number) {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || count === 0) return;
    const relative = clientX - box.left - MARGIN.left;
    const index = count > 1 ? Math.round(relative / step) : 0;
    setActive(Math.min(count - 1, Math.max(0, index)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      setActive((index) =>
        Math.min(count - 1, Math.max(0, (index ?? (delta > 0 ? -1 : count)) + delta))
      );
    } else if (event.key === "Escape") {
      setActive(null);
    }
  }

  const point = active !== null ? series[active] : null;
  const tooltipLeft =
    active !== null ? Math.min(Math.max(x(active), 110), Math.max(110, width - 110)) : 0;
  const total = values.reduce((sum, value) => sum + value, 0);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Évolution des ventes</h2>
          <p className="mt-0.5 text-sm text-ink-soft">
            {metric === "revenue"
              ? `${formatPrice(total)} encaissés sur la période`
              : `${plain.format(total)} commandes payées sur la période`}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Mesure affichée"
          className="inline-flex rounded-full border border-line bg-cream/60 p-1"
        >
          {METRICS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={metric === item.key}
              onClick={() => setMetric(item.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                metric === item.key
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <svg width="18" height="4" aria-hidden="true">
            <line x1="1" y1="2" x2="17" y2="2" stroke={CHART.current} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          Période choisie
        </span>
        <span className="inline-flex items-center gap-2">
          <svg width="18" height="4" aria-hidden="true">
            <line x1="1" y1="2" x2="17" y2="2" stroke={CHART.previous} strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" />
          </svg>
          Période précédente
        </span>
      </div>

      <div
        ref={boxRef}
        tabIndex={0}
        role="group"
        aria-label="Graphique des ventes. Flèches gauche et droite pour parcourir les valeurs."
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => pick(event.clientX)}
        onPointerLeave={() => setActive(null)}
        className="relative mt-2 rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
        style={{ height: HEIGHT }}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} className="block touch-pan-y" aria-hidden="true">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={width - MARGIN.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={CHART.grid}
                  strokeWidth="1"
                />
                <text
                  x={MARGIN.left - 10}
                  y={y(tick)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-ink-soft text-[11px] tabular-nums"
                >
                  {metric === "revenue" ? compact.format(tick) : plain.format(tick)}
                </text>
              </g>
            ))}

            {series.map((item, index) =>
              index % labelEvery === 0 || index === count - 1 ? (
                index !== count - 1 && count - 1 - index < labelEvery / 2 ? null : (
                  <text
                    key={index}
                    x={x(index)}
                    y={HEIGHT - 10}
                    textAnchor={index === 0 && count > 1 ? "start" : index === count - 1 && count > 1 ? "end" : "middle"}
                    className="fill-ink-soft text-[11px]"
                  >
                    {item.label}
                  </text>
                )
              ) : null
            )}

            <path d={areaPath} fill={CHART.current} fillOpacity="0.1" />
            <path
              d={previousPath}
              fill="none"
              stroke={CHART.previous}
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={currentPath}
              fill="none"
              stroke={CHART.current}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {active !== null && (
              <>
                <line
                  x1={x(active)}
                  x2={x(active)}
                  y1={MARGIN.top}
                  y2={MARGIN.top + plotHeight}
                  stroke="#393e28"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                />
                <circle
                  cx={x(active)}
                  cy={y(previousValues[active])}
                  r="4"
                  fill={CHART.previous}
                  stroke={CHART.surface}
                  strokeWidth="2"
                />
                <circle
                  cx={x(active)}
                  cy={y(values[active])}
                  r="5"
                  fill={CHART.current}
                  stroke={CHART.surface}
                  strokeWidth="2"
                />
              </>
            )}

            {active === null && count > 0 && (
              <circle
                cx={x(count - 1)}
                cy={y(values[count - 1])}
                r="4.5"
                fill={CHART.current}
                stroke={CHART.surface}
                strokeWidth="2"
              />
            )}
          </svg>
        )}

        {point && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 w-[13.5rem] -translate-x-1/2 rounded-2xl border border-line bg-surface p-3 shadow-[0_16px_40px_-20px_rgba(57,62,40,0.5)]"
            style={{ left: tooltipLeft }}
          >
            <p className="text-xs font-medium text-ink-soft first-letter:uppercase">
              {point.tooltip}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: CHART.current }} />
              <span className="text-sm font-semibold text-ink">
                {format(values[active], metric)}
              </span>
            </div>
            <div className="mt-1.5 flex items-start gap-2">
              <span aria-hidden="true" className="mt-2 h-0.5 w-3 rounded-full" style={{ background: CHART.previous }} />
              <span className="text-xs text-ink-soft">
                <span className="font-semibold text-ink">
                  {format(previousValues[active], metric)}
                </span>
                {point.prevTooltip && (
                  <span className="block first-letter:uppercase">{point.prevTooltip}</span>
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      <details className="group mt-3">
        <summary className="cursor-pointer list-none text-xs font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          <span className="group-open:hidden">Voir les données en tableau</span>
          <span className="hidden group-open:inline">Masquer le tableau</span>
        </summary>
        <div className="mt-3 max-h-72 overflow-auto rounded-2xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-cream text-xs uppercase tracking-caps text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">Période</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Ventes</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Commandes</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Période préc.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {series.map((item, index) => (
                <tr key={index}>
                  <td className="px-4 py-2 text-ink first-letter:uppercase">{item.tooltip}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right text-ink">{formatPrice(item.revenue)}</td>
                  <td className="px-4 py-2 text-right text-ink">{item.orders}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right text-ink-soft">{formatPrice(item.prevRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
