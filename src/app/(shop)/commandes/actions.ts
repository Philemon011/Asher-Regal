"use server";

import { revalidatePath } from "next/cache";
import { isMomoOperator } from "@/lib/payment";
import { createClient } from "@/lib/supabase/server";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SubmitProofResult =
  | { ok: true }
  | {
      ok: false;
      code: "auth" | "invalid" | "expired" | "closed" | "unknown";
    };

// Appelée APRÈS le dépôt du fichier : la base vérifie la commande,
// le dossier du fichier et son existence.
export async function submitPaymentProof(
  orderId: string,
  path: string,
  method: string
): Promise<SubmitProofResult> {
  if (
    typeof orderId !== "string" ||
    typeof path !== "string" ||
    typeof method !== "string" ||
    !UUID.test(orderId) ||
    !isMomoOperator(method) ||
    path.length > 200
  ) {
    return { ok: false, code: "invalid" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "auth" };

  if (!path.startsWith(`${user.id}/${orderId}/`)) {
    return { ok: false, code: "invalid" };
  }

  const { error } = await supabase.rpc("submit_payment_proof", {
    p_order_id: orderId,
    p_path: path,
    p_method: method,
  });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("payment_expired")) return { ok: false, code: "expired" };
    if (/not_pending|already_submitted|order_not_found/.test(message)) {
      return { ok: false, code: "closed" };
    }
    if (/invalid_(proof|method)/.test(message)) {
      return { ok: false, code: "invalid" };
    }
    if (message.includes("not_authenticated")) return { ok: false, code: "auth" };

    console.error("submit_payment_proof a échoué :", error.code);
    return { ok: false, code: "unknown" };
  }

  revalidatePath(`/commandes/${orderId}`);
  revalidatePath("/compte/commandes");
  revalidatePath("/admin/commandes");
  revalidatePath("/admin");
  return { ok: true };
}
