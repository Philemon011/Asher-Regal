"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  hint?: string;
};

// Liste déroulante aux couleurs du site, qui remplace le <select> du navigateur.
// Au clavier : flèches, Début/Fin, Entrée/Espace, Échap, et taper une lettre.
// Avec `name`, la valeur est envoyée dans le formulaire comme un vrai champ.
export function Select({
  id,
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Choisir…",
  invalid = false,
  disabled = false,
  className = "",
}: {
  id?: string;
  name?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const autoId = useId();
  const buttonId = id ?? `select-${autoId}`;
  const listId = `${buttonId}-liste`;

  const [inner, setInner] = useState(defaultValue ?? "");
  const selected = value ?? inner;
  const selectedIndex = options.findIndex((option) => option.value === selected);
  const current = selectedIndex >= 0 ? options[selectedIndex] : null;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [upward, setUpward] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  function openList() {
    if (disabled || options.length === 0) return;
    // S'il manque de place en bas, la liste s'ouvre vers le haut.
    const box = buttonRef.current?.getBoundingClientRect();
    if (box) {
      const below = window.innerHeight - box.bottom;
      setUpward(below < 280 && box.top > below);
    }
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    if (value === undefined) setInner(option.value);
    if (option.value !== selected) onValueChange?.(option.value);
    close();
  }

  // Liste ouverte : le focus y passe, l'option active reste visible.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  // Clic à l'extérieur : on ferme.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function typeAhead(key: string, now: number) {
    const text = now - typed.current.at < 700 ? typed.current.text + key : key;
    typed.current = { text, at: now };
    const lower = text.toLocaleLowerCase("fr");
    const start = open ? active : Math.max(selectedIndex, 0);
    const order = [
      ...options.slice(start + (text.length === 1 ? 1 : 0)),
      ...options.slice(0, start + (text.length === 1 ? 1 : 0)),
    ];
    const match = order.find((option) =>
      option.label.toLocaleLowerCase("fr").startsWith(lower)
    );
    return match ? options.indexOf(match) : -1;
  }

  function onButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openList();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const index = typeAhead(event.key, event.timeStamp);
      if (index >= 0) {
        if (value === undefined) setInner(options[index].value);
        if (options[index].value !== selected) onValueChange?.(options[index].value);
      }
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => Math.min(index + 1, last));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((index) => Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        break;
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          const index = typeAhead(event.key, event.timeStamp);
          if (index >= 0) setActive(index);
        }
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={selected} />}

      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKeyDown}
        className={`flex h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-surface pl-4 pr-3 text-left text-base outline-none transition focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-60 ${
          open ? "border-ink ring-4 ring-accent/30" : invalid ? "border-red-400" : "border-line hover:border-ink/40"
        }`}
      >
        <span className={`min-w-0 truncate ${current ? "text-ink" : "text-ink-soft/60"}`}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-ink-soft transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={buttonId}
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKeyDown}
          className={`absolute inset-x-0 z-40 max-h-64 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_-24px_rgba(57,62,40,0.45)] outline-none ${
            upward ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {options.map((option, index) => {
            const isSelected = option.value === selected;
            const isActive = index === active;
            return (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-ink transition-colors ${
                  isActive ? "bg-rose/60" : ""
                } ${isSelected ? "font-semibold" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block truncate">{option.label}</span>
                  {option.hint && (
                    <span className="block truncate text-xs font-normal text-ink-soft">
                      {option.hint}
                    </span>
                  )}
                </span>
                {isSelected && (
                  <Check aria-hidden="true" className="size-4 shrink-0 text-olive" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
