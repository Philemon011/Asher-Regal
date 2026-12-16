import type { SupportAuthor, ThreadMessage } from "@/lib/support";

const timeFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Porto-Novo",
});

// Conversation : les messages de « moi » à droite, ceux de l'autre à gauche.
export function SupportThread({
  messages,
  viewer,
  customerName,
}: {
  messages: ThreadMessage[];
  viewer: SupportAuthor;
  customerName: string;
}) {
  return (
    <ol className="space-y-5">
      {messages.map((message) => {
        const mine = message.author_role === viewer;
        const author =
          message.author_role === "admin"
            ? "Asher Regal"
            : viewer === "customer"
              ? "Vous"
              : customerName || "Client";

        return (
          <li
            key={message.id}
            className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
          >
            <p className="mb-1 px-1 text-xs text-ink-soft">
              <span className="font-semibold text-ink">{author}</span> ·{" "}
              {timeFormatter.format(new Date(message.created_at))}
            </p>
            <div
              className={`max-w-[92%] rounded-3xl px-4 py-3 text-sm leading-relaxed text-ink sm:max-w-[80%] ${
                mine
                  ? "rounded-tr-md bg-sage/80"
                  : "rounded-tl-md border border-line bg-surface"
              }`}
            >
              <p className="whitespace-pre-line break-words">{message.body}</p>
              {message.photos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {message.photos.map((url, index) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire */}
                      <img
                        src={url}
                        alt={`Photo jointe ${index + 1}`}
                        className="size-24 rounded-2xl border border-line object-cover sm:size-28"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
