"use server";

import { revalidatePath } from "next/cache";
import { isSupportType } from "@/lib/support";
import { createClient } from "@/lib/supabase/server";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SupportErrorCode =
  | "auth"
  | "invalid"
  | "order_required"
  | "photos"
  | "too_many"
  | "unknown";

export type SupportActionResult =
  | { ok: true; id: string }
  | { ok: false; code: SupportErrorCode };

function cleanPaths(paths: unknown, userId: string): string[] | null {
  if (!Array.isArray(paths) || paths.length > 3) return null;
  const clean = paths.filter((path): path is string => typeof path === "string");
  if (clean.length !== paths.length) return null;
  if (!clean.every((path) => path.length <= 200 && path.startsWith(`${userId}/`))) {
    return null;
  }
  return clean;
}

function mapError(message: string): SupportErrorCode {
  if (message.includes("not_authenticated")) return "auth";
  if (message.includes("order_required")) return "order_required";
  if (/invalid_attachment|too_many_attachments/.test(message)) return "photos";
  if (/too_many_(requests|messages)/.test(message)) return "too_many";
  if (/invalid_|request_not_found/.test(message)) return "invalid";
  return "unknown";
}

// Nouvelle demande, avec son premier message.
export async function createSupportRequest(input: {
  type: string;
  orderId: string | null;
  subject: string;
  body: string;
  attachments: string[];
}): Promise<SupportActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "auth" };

  const type = String(input?.type ?? "");
  const orderId = input?.orderId ? String(input.orderId) : null;
  const subject = String(input?.subject ?? "").trim();
  const body = String(input?.body ?? "").trim();
  const attachments = cleanPaths(input?.attachments ?? [], user.id);

  if (
    !isSupportType(type) ||
    (orderId !== null && !UUID.test(orderId)) ||
    subject.length < 3 ||
    subject.length > 120 ||
    body.length < 10 ||
    body.length > 2000 ||
    attachments === null
  ) {
    return { ok: false, code: "invalid" };
  }

  const { data, error } = await supabase.rpc("create_support_request", {
    p_type: type,
    p_order_id: orderId,
    p_subject: subject,
    p_body: body,
    p_attachments: attachments,
  });

  if (error || typeof data !== "string") {
    const code = mapError(error?.message ?? "");
    if (code === "unknown") {
      console.error("create_support_request a échoué :", error?.code);
    }
    return { ok: false, code };
  }

  revalidatePath("/compte/demandes");
  revalidatePath("/admin/reclamations");
  return { ok: true, id: data };
}

// Réponse du client dans une demande existante.
export async function replyToSupportRequest(input: {
  requestId: string;
  body: string;
  attachments: string[];
}): Promise<SupportActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "auth" };

  const requestId = String(input?.requestId ?? "");
  const body = String(input?.body ?? "").trim();
  const attachments = cleanPaths(input?.attachments ?? [], user.id);

  if (!UUID.test(requestId) || body.length < 1 || body.length > 2000 || attachments === null) {
    return { ok: false, code: "invalid" };
  }

  const { error } = await supabase.rpc("add_support_message", {
    p_request_id: requestId,
    p_body: body,
    p_attachments: attachments,
  });

  if (error) {
    const code = mapError(error.message ?? "");
    if (code === "unknown") {
      console.error("add_support_message a échoué :", error.code);
    }
    return { ok: false, code };
  }

  revalidatePath(`/compte/demandes/${requestId}`);
  revalidatePath("/compte/demandes");
  revalidatePath(`/admin/reclamations/${requestId}`);
  revalidatePath("/admin/reclamations");
  return { ok: true, id: requestId };
}
