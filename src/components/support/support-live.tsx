"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Garde la discussion à jour sans actualiser : un nouveau message ou un
// changement de statut recharge la page (le brouillon en cours est conservé).
export function SupportLive({ requestId }: { requestId: string }) {
  const router = useRouter();

  useEffect(() => {
    const client = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    let timer: number | undefined;

    // Plusieurs événements rapprochés : un seul rechargement.
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!cancelled) router.refresh();
      }, 300);
    };

    (async () => {
      // Le temps réel doit connaître la session avant de s'abonner,
      // sinon les règles de lecture ne laissent rien passer.
      const { data } = await client.auth.getSession();
      if (cancelled) return;
      await client.realtime.setAuth(data.session?.access_token ?? null);
      if (cancelled) return;

      channel = client
        .channel(`demande:${requestId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "support_messages",
            filter: `request_id=eq.${requestId}`,
          },
          refresh
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "support_requests",
            filter: `id=eq.${requestId}`,
          },
          refresh
        )
        .subscribe();
    })().catch(() => {});

    // Filet de sécurité : retour sur l'onglet, et toutes les 30 s.
    const sync = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const poll = window.setInterval(sync, 30_000);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", sync);
      if (channel) client.removeChannel(channel);
    };
  }, [requestId, router]);

  return null;
}
