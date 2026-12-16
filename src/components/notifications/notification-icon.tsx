import {
  AlarmClock,
  Bell,
  ChefHat,
  CircleX,
  MessageCircle,
  MessageCircleCheck,
  MessageCirclePlus,
  PackageCheck,
  PartyPopper,
  ReceiptText,
  ShoppingBag,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// Une icône et une couleur par famille : commande, paiement, messages…
type Style = { icon: LucideIcon; tint: string };

const ORDER: Style = { icon: ShoppingBag, tint: "bg-vanilla text-olive" };
const PROOF: Style = { icon: ReceiptText, tint: "bg-lavender text-olive" };
const PAID: Style = { icon: Wallet, tint: "bg-sage text-olive" };
const REMINDER: Style = { icon: AlarmClock, tint: "bg-accent/35 text-ink" };
const PROBLEM: Style = { icon: CircleX, tint: "bg-red-100 text-red-700" };
const MESSAGE: Style = { icon: MessageCircle, tint: "bg-rose text-ink" };

const KINDS: Record<string, Style> = {
  order_created: ORDER,
  admin_new_order: ORDER,
  proof_received: PROOF,
  admin_proof_submitted: PROOF,
  proof_rejected: { icon: ReceiptText, tint: "bg-red-100 text-red-700" },
  payment_reminder: REMINDER,
  order_paid: PAID,
  order_preparing: { icon: ChefHat, tint: "bg-peach text-ink" },
  order_ready: { icon: PackageCheck, tint: "bg-sage text-olive" },
  order_delivered: { icon: PartyPopper, tint: "bg-gold/25 text-ink" },
  order_cancelled: PROBLEM,
  order_expired: PROBLEM,
  admin_order_expired: PROBLEM,
  support_created: { icon: MessageCirclePlus, tint: "bg-rose text-ink" },
  admin_support_new: { icon: MessageCirclePlus, tint: "bg-rose text-ink" },
  support_reply: MESSAGE,
  admin_support_message: MESSAGE,
  support_resolved: { icon: MessageCircleCheck, tint: "bg-sage text-olive" },
};

const FALLBACK: Style = { icon: Bell, tint: "bg-cream text-ink" };

export function NotificationIcon({
  kind,
  unread,
}: {
  kind: string;
  unread: boolean;
}) {
  const { icon: Icon, tint } = KINDS[kind] ?? FALLBACK;

  return (
    <span aria-hidden="true" className="relative mt-0.5 shrink-0">
      <span className={`grid size-9 place-items-center rounded-xl ${tint}`}>
        <Icon className="size-[18px]" strokeWidth={2} />
      </span>
      {unread && (
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-surface bg-accent" />
      )}
    </span>
  );
}

