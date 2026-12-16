"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Result = { ok: true } | { ok: false; code: string };

function refresh(requestId: string) {
  revalidatePath("/admin/reclamations");
  revalidatePath(`/admin/reclamations/${requestId}`);
  revalidatePath("/compte/demandes");
  revalidatePath(`/compte/demandes/${requestId}`);
}

// Réponse de la boutique (sans photo).
export async function adminReply(input: {
  requestId: string;
  body: string;
  attachments: string[];
}): Promise<Result> {
  const requestId = String(input?.requestId ?? "");
  const body = String(input?.body ?? "").trim();
  if (!UUID.test(requestId) || body.length < 1 || body.length > 2000) {
    return { ok: false, code: "invalid" };
  }

  const { supabase } = await requireAdmin(`/admin/reclamations/${requestId}`);
  const { error } = await supabase.rpc("add_support_message", {
    p_request_id: requestId,
    p_body: body,
    p_attachments: [],
  });

  if (error) {
    console.error("Réponse admin impossible :", error.code, error.message);
    return { ok: false, code: /invalid_|not_found/.test(error.message) ? "invalid" : "unknown" };
  }

  refresh(requestId);
  return { ok: true };
}

export type StatusState = { error?: string } | null;

// Marquer résolue, ou rouvrir.
export async function setSupportStatus(
  _previous: StatusState,
  formData: FormData
): Promise<StatusState> {
  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!UUID.test(requestId) || !["in_progress", "resolved"].includes(status)) {
    return { error: "Demande invalide." };
  }

  const { supabase } = await requireAdmin(`/admin/reclamations/${requestId}`);
  const { error } = await supabase.rpc("set_support_status", {
    p_request_id: requestId,
    p_status: status,
  });

  if (error) {
    console.error("Statut de demande impossible :", error.code, error.message);
    return { error: "Le statut n'a pas pu être changé. Actualisez la page." };
  }

  refresh(requestId);
  return null;
}
