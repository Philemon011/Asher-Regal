import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { GuestChoice } from "@/components/auth/guest-choice";
import { SupportForm, type OrderOption } from "@/components/support/support-form";
import { formatPrice } from "@/lib/catalog";
import { isSupportType } from "@/lib/support";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Nous écrire",
  robots: { index: false, follow: false },
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Porto-Novo",
});

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; commande?: string }>;
}) {
  const params = await searchParams;
  const type = params.type && isSupportType(params.type) ? params.type : null;
  const orderParam =
    params.commande && UUID.test(params.commande) ? params.commande : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const back = new URLSearchParams();
    if (type) back.set("type", type);
    if (orderParam) back.set("commande", orderParam);
    const next = back.size ? `/aide?${back}` : "/aide";
    return (
      <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-2xl">
          <div className="text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose text-ink">
              <HeartHandshake className="size-7" aria-hidden="true" />
            </div>
            <h1 className="mt-6 font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
              Nous écrire
            </h1>
            <p className="mx-auto mt-4 max-w-md text-ink-soft">
              Écrivez-nous sans compte, ou connectez-vous pour retrouver vos
              commandes.
            </p>
          </div>
          <GuestChoice
            next={next}
            guestTitle="Continuer sans compte"
            guestText="Laissez votre nom et votre téléphone, nous vous répondons."
          />
        </div>
      </section>
    );
  }

  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, total, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("Aide : lecture des commandes impossible :", error.code);
  }

  const orders: OrderOption[] = (data ?? []).map((order) => ({
    id: order.id as string,
    title: `Commande n° ${order.order_number}`,
    detail: `${dateFormatter.format(new Date(order.created_at as string))} · ${formatPrice(order.total as number)}`,
  }));

  // Seule une commande du client peut être présélectionnée.
  const initialOrderId =
    orderParam && orders.some((order) => order.id === orderParam)
      ? orderParam
      : null;

  return (
    <section className="px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose text-ink">
            <HeartHandshake className="size-7" aria-hidden="true" />
          </div>
          <h1 className="mt-6 font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
            Nous écrire
          </h1>
          <p className="mx-auto mt-4 max-w-md text-ink-soft">
            Une question, un souci, une idée : dites-le-nous. Vous suivrez
            notre réponse dans{" "}
            <Link href="/compte/demandes" className="font-medium text-ink underline underline-offset-4">
              Mes demandes
            </Link>
            .
          </p>
        </div>

        <div className="mt-10 rounded-3xl border border-line bg-surface p-5 sm:p-8">
          <SupportForm
            userId={user.id}
            orders={orders}
            initialType={type}
            initialOrderId={initialOrderId}
            askContact={user.is_anonymous === true}
          />
        </div>
      </div>
    </section>
  );
}
