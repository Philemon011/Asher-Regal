"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, CheckCheck } from "lucide-react";
import { NotificationIcon } from "@/components/notifications/notification-icon";
import { createClient } from "@/lib/supabase/client";

type Audience = "customer" | "admin";

type Notification = {
  id: string;
  order_id: string | null;
  support_request_id: string | null;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

const PAGE = 20;
const COLUMNS = "id, order_id, support_request_id, kind, title, body, read_at, created_at";

// Un seul client navigateur pour toute la page.
let browserClient: ReturnType<typeof createClient> | null = null;
function supabase() {
  browserClient ??= createClient();
  return browserClient;
}

const relative = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });

function timeAgo(iso: string, now: number) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "à l'instant";
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  if (abs < 86400 * 30) return relative.format(Math.round(seconds / 86400), "day");
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}

// Petit carillon synthétisé (aucun fichier son à charger).
function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const context = new AudioCtx();
    [880, 1320].forEach((frequency, index) => {
      const start = context.currentTime + index * 0.14;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.4);
    });
    window.setTimeout(() => context.close(), 1000);
  } catch {
    // Son bloqué par le navigateur : la notification reste visible.
  }
}

export function NotificationBell({
  userId,
  audience,
  sound = false,
  align = "right",
}: {
  userId: string;
  audience: Audience;
  sound?: boolean;
  align?: "left" | "right";
}) {
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const container = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const client = supabase();
    const [list, count] = await Promise.all([
      client
        .from("notifications")
        .select(COLUMNS)
        .eq("audience", audience)
        .order("created_at", { ascending: false })
        .limit(PAGE),
      client
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("audience", audience)
        .is("read_at", null),
    ]);
    if (!list.error) setItems((list.data ?? []) as Notification[]);
    if (!count.error) setUnread(count.count ?? 0);
  }, [audience]);

  // Chargement, puis écoute en temps réel.
  useEffect(() => {
    const client = supabase();
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | null = null;

    (async () => {
      // La base ne transmet à chacun que SES notifications : le temps réel
      // doit donc connaître la session AVANT de s'abonner. Sans cela, la
      // connexion se fait en « visiteur anonyme » et rien n'arrive.
      const { data } = await client.auth.getSession();
      if (cancelled) return;
      await client.realtime.setAuth(data.session?.access_token ?? null);
      if (cancelled) return;

      channel = client
        .channel(`notifications:${audience}:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as Notification & { audience: Audience };
            if (cancelled || row.audience !== audience) return;
            setItems((current) =>
              [row, ...current.filter((item) => item.id !== row.id)].slice(0, PAGE)
            );
            setUnread((count) => count + 1);
            setNow(Date.now());
            if (sound) playChime();
          }
        )
        .subscribe(() => {
          // Premier chargement, puis à chaque (re)connexion ou coupure.
          if (!cancelled) load().catch(() => {});
        });
    })().catch(() => {
      // Temps réel indisponible : la resynchronisation ci-dessous prend le relais.
      if (!cancelled) load().catch(() => {});
    });

    return () => {
      cancelled = true;
      if (channel) client.removeChannel(channel);
    };
  }, [audience, userId, sound, load]);

  // Filet de sécurité : resynchronisation au retour sur l'onglet et chaque
  // minute tant que la page est visible (si le temps réel a décroché).
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "visible") load().catch(() => {});
    };
    const timer = window.setInterval(sync, 60_000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [load]);

  // Fermeture au clic extérieur ou avec Échap ; l'heure relative se met à jour.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markRead(id: string) {
    const target = items.find((item) => item.id === id);
    if (!target || target.read_at) return;
    const stamp = new Date().toISOString();
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, read_at: stamp } : item))
    );
    setUnread((count) => Math.max(0, count - 1));
    await supabase()
      .from("notifications")
      .update({ read_at: stamp })
      .eq("id", id);
  }

  async function markAllRead() {
    if (unread === 0) return;
    const stamp = new Date().toISOString();
    setItems((current) =>
      current.map((item) => (item.read_at ? item : { ...item, read_at: stamp }))
    );
    setUnread(0);
    await supabase()
      .from("notifications")
      .update({ read_at: stamp })
      .eq("audience", audience)
      .is("read_at", null);
  }

  function hrefFor(item: Notification) {
    if (item.support_request_id) {
      return audience === "admin"
        ? `/admin/reclamations/${item.support_request_id}`
        : `/compte/demandes/${item.support_request_id}`;
    }
    if (!item.order_id) return audience === "admin" ? "/admin" : "/compte/commandes";
    return audience === "admin"
      ? `/admin/commandes/${item.order_id}`
      : `/commandes/${item.order_id}`;
  }

  const badge = unread > 99 ? "99+" : String(unread);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        onClick={() => {
          setNow(Date.now());
          setOpen((value) => !value);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unread > 0
            ? `Notifications, ${unread} non lue${unread > 1 ? "s" : ""}`
            : "Notifications"
        }
        className="relative grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-rose/60"
      >
        <Bell className="size-5" aria-hidden="true" />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key={badge}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-ink ring-2 ring-cream"
            >
              {badge}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            // Téléphone : pleine largeur de l'écran (la cloche n'est pas au bord).
            // À partir de sm : accroché sous la cloche.
            className={`fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_20px_50px_-24px_rgba(57,62,40,0.45)] sm:absolute sm:inset-x-auto sm:top-14 sm:w-[22rem] ${
              align === "right" ? "sm:right-0" : "sm:left-0"
            }`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-ink">Notifications</p>
              <button
                type="button"
                onClick={markAllRead}
                disabled={unread === 0}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-ink-soft transition-colors hover:bg-rose/60 hover:text-ink disabled:pointer-events-none disabled:opacity-40"
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  Tout marquer<span className="hidden sm:inline"> comme</span> lu
                </span>
              </button>
            </div>

            {items.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <Bell className="mx-auto size-8 text-line" aria-hidden="true" />
                <p className="mt-3 text-sm text-ink-soft">
                  Aucune notification pour le moment.
                </p>
              </div>
            ) : (
              <ul className="max-h-[min(26rem,70vh)] divide-y divide-line overflow-y-auto">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={hrefFor(item)}
                      onClick={() => {
                        setOpen(false);
                        markRead(item.id).catch(() => {});
                      }}
                      className={`flex gap-3 px-4 py-3 transition-colors hover:bg-rose/40 ${
                        item.read_at ? "" : "bg-peach/50"
                      }`}
                    >
                      <NotificationIcon kind={item.kind} unread={!item.read_at} />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm text-ink ${
                            item.read_at ? "font-medium" : "font-semibold"
                          }`}
                        >
                          {item.title}
                          {!item.read_at && <span className="sr-only"> (non lue)</span>}
                        </span>
                        {item.body && (
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                            {item.body}
                          </span>
                        )}
                        <span className="mt-1 block text-[11px] text-ink-soft/80">
                          {timeAgo(item.created_at, now)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
