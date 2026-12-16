import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, MessageCirclePlus } from "lucide-react";
import {
  SUPPORT_STATUS,
  SUPPORT_TYPES,
  type SupportStatus,
  type SupportType,
} from "@/lib/support";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Mes demandes",
  robots: { index: false, follow: false },
};

type RequestRow = {
  id: string;
  request_number: number;
  type: SupportType;
  subject: string;
  status: SupportStatus;
  last_message_at: string;
  last_message_by: "customer" | "admin";
};

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Africa/Porto-Novo",
});

export default async function MyRequestsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/connexion?next=%2Fcompte%2Fdemandes");

  // Filtre explicite : un admin ne doit voir ici que SES demandes.
  const { data, error } = await supabase
    .from("support_requests")
    .select("id, request_number, type, subject, status, last_message_at, last_message_by")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("Lecture des demandes impossible :", error.code);
    throw new Error("Demandes indisponibles");
  }

  const requests = (data ?? []) as RequestRow[];

  return (
    <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <h1 className="font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
            Mes demandes
          </h1>
          <p className="mx-auto mt-4 max-w-md text-ink-soft">
            Vos questions et réclamations, et nos réponses.
          </p>
          <Link
            href="/aide"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border-2 border-ink bg-cocoa px-6 text-sm font-medium text-cream transition-transform motion-safe:active:scale-95"
          >
            <MessageCirclePlus className="size-4" aria-hidden="true" />
            Nouvelle demande
          </Link>
        </div>

        {requests.length === 0 ? (
          <div className="mx-auto mt-12 max-w-md rounded-3xl bg-gradient-to-br from-peach/70 via-rose/60 to-lavender/70 px-6 py-14 text-center">
            <h2 className="font-display text-2xl uppercase text-ink">
              Aucune demande
            </h2>
            <p className="mt-3 text-sm text-ink-soft">
              Vos prochaines demandes apparaîtront ici.
            </p>
          </div>
        ) : (
          <ul className="mt-10 space-y-4">
            {requests.map((request) => {
              const status = SUPPORT_STATUS[request.status];
              const type = SUPPORT_TYPES[request.type];
              const answered =
                request.last_message_by === "admin" && request.status !== "resolved";

              return (
                <li key={request.id}>
                  <Link
                    href={`/compte/demandes/${request.id}`}
                    className="group block rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-ink/40 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-caps text-ink-soft">
                          <span aria-hidden="true" className={`size-2 rounded-full ${type.tint}`} />
                          {type.label} · n° {request.request_number}
                        </p>
                        <p className="mt-1 break-words font-display text-xl text-ink">
                          {request.subject}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                      <span className="text-ink-soft">
                        {answered ? (
                          <strong className="font-semibold text-ink">
                            Nouvelle réponse
                          </strong>
                        ) : (
                          "Dernier message"
                        )}{" "}
                        · {dateFormatter.format(new Date(request.last_message_at))}
                      </span>
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        Ouvrir
                        <ArrowRight
                          className="size-4 transition-transform motion-safe:group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
