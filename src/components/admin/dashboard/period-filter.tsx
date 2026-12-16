"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronDown, LoaderCircle } from "lucide-react";
import { PRESETS, type DashboardRange } from "@/lib/dashboard";

// Filtre de période (en haut du tableau de bord) + contenu qu'il pilote.
// Pendant le rechargement, le contenu reste affiché, simplement atténué.
export function PeriodFilter({
  range,
  today,
  children,
}: {
  range: Pick<DashboardRange, "preset" | "label" | "fromDay" | "toDay">;
  today: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(range.fromDay);
  const [to, setTo] = useState(range.toDay);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function go(query: string) {
    setOpen(false);
    startTransition(() => {
      router.push(query ? `/admin?${query}` : "/admin", { scroll: false });
    });
  }

  function applyCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!from || !to) {
      setError("Choisissez les deux dates.");
      return;
    }
    if (from > to) {
      setError("La date de début doit précéder la date de fin.");
      return;
    }
    setError(null);
    go(new URLSearchParams({ du: from, au: to }).toString());
  }

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div ref={rootRef} className="relative">
          <button
            ref={buttonRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => {
              setFrom(range.fromDay);
              setTo(range.toDay);
              setError(null);
              setOpen((value) => !value);
            }}
            className={`inline-flex h-11 items-center gap-2.5 rounded-full border bg-surface pl-4 pr-3 text-sm font-medium text-ink transition ${
              open ? "border-ink ring-4 ring-accent/30" : "border-line hover:border-ink/40"
            }`}
          >
            <CalendarDays className="size-4 text-ink-soft" aria-hidden="true" />
            <span>{range.label}</span>
            <ChevronDown
              className={`size-4 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {open && (
            <div
              role="dialog"
              aria-label="Choisir la période"
              className="absolute left-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_-24px_rgba(57,62,40,0.45)]"
            >
              <ul>
                {PRESETS.map((preset) => {
                  const active = range.preset === preset.key;
                  return (
                    <li key={preset.key}>
                      <button
                        type="button"
                        onClick={() =>
                          go(preset.key === "30j" ? "" : `periode=${preset.key}`)
                        }
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-rose/50 ${
                          active ? "font-semibold" : ""
                        }`}
                      >
                        {preset.label}
                        {active && (
                          <Check className="size-4 text-olive" strokeWidth={2.5} aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              <form
                onSubmit={applyCustom}
                className="mt-1.5 border-t border-line px-2 pb-1.5 pt-3"
              >
                <p className="text-xs font-semibold uppercase tracking-caps text-ink-soft">
                  Période personnalisée
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-xs text-ink-soft">
                    Du
                    <input
                      type="date"
                      value={from}
                      max={today}
                      onChange={(event) => setFrom(event.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-line bg-cream/50 px-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-accent/30"
                    />
                  </label>
                  <label className="text-xs text-ink-soft">
                    Au
                    <input
                      type="date"
                      value={to}
                      max={today}
                      onChange={(event) => setTo(event.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-line bg-cream/50 px-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-accent/30"
                    />
                  </label>
                </div>
                {error && (
                  <p role="alert" className="mt-2 text-xs text-red-700">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  className="mt-3 h-10 w-full rounded-full bg-cocoa text-sm font-medium text-cream transition-transform motion-safe:active:scale-[0.98]"
                >
                  Appliquer
                </button>
              </form>
            </div>
          )}
        </div>

        <p className="text-sm text-ink-soft">comparé à la période précédente</p>

        {pending && (
          <LoaderCircle
            className="size-4 text-ink-soft motion-safe:animate-spin"
            aria-label="Mise à jour…"
          />
        )}
      </div>

      <div
        aria-busy={pending}
        className={`transition-opacity duration-200 ${pending ? "opacity-50" : ""}`}
      >
        {children}
      </div>
    </>
  );
}
