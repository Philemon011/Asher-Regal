"use client";

import { useActionState } from "react";
import { CheckCircle2, LoaderCircle, RotateCcw } from "lucide-react";
import { setSupportStatus } from "@/app/(admin)/admin/reclamations/actions";
import type { SupportStatus } from "@/lib/support";

export function SupportStatusButton({
  requestId,
  status,
}: {
  requestId: string;
  status: SupportStatus;
}) {
  const [state, action, pending] = useActionState(setSupportStatus, null);
  const resolved = status === "resolved";
  const Icon = pending ? LoaderCircle : resolved ? RotateCcw : CheckCircle2;

  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="status" value={resolved ? "in_progress" : "resolved"} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-11 items-center gap-2 rounded-full border-2 px-5 text-sm font-medium transition-transform motion-safe:active:scale-95 disabled:opacity-70 ${
          resolved
            ? "border-line bg-surface text-ink hover:bg-rose/50"
            : "border-ink bg-olive text-cream"
        }`}
      >
        <Icon
          className={`size-4 ${pending ? "motion-safe:animate-spin" : ""}`}
          aria-hidden="true"
        />
        {resolved ? "Rouvrir la demande" : "Marquer comme résolue"}
      </button>
      {state?.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
