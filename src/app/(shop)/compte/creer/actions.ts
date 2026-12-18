"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const UPGRADE_COOKIE = "guest_upgrade";

export type UpgradeState = {
  error?: string;
  notice?: "check-email";
  email?: string;
} | null;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email();

const passwordSchema = z
  .string()
  .min(8, "Au moins 8 caractères.")
  .max(72, "72 caractères maximum.")
  .regex(/[A-Za-z]/, "Ajoutez au moins une lettre.")
  .regex(/\d/, "Ajoutez au moins un chiffre.");

async function getOrigin() {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
}

// Étape 1 : l'invité ajoute son e-mail. Ses commandes restent sur le même compte.
export async function linkGuestEmail(
  _previous: UpgradeState,
  formData: FormData
): Promise<UpgradeState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (!user.is_anonymous) redirect("/compte/commandes");

  const raw = String(formData.get("email") ?? "");
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Entrez une adresse e-mail valide.", email: raw };
  }

  // Après le clic dans l'e-mail, on revient choisir le mot de passe.
  const cookieStore = await cookies();
  cookieStore.set("auth_next", "/compte/creer", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24,
  });
  // Seul cet invité pourra choisir un mot de passe à l'étape 2.
  cookieStore.set(UPGRADE_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24,
  });

  const origin = await getOrigin();
  const { error } = await supabase.auth.updateUser(
    { email: parsed.data },
    { emailRedirectTo: `${origin}/auth/callback` }
  );

  if (error) {
    let message = "Impossible d'enregistrer cet e-mail pour le moment.";
    if (error.code === "email_exists" || error.code === "user_already_exists") {
      message =
        "Un compte existe déjà avec cet e-mail. Utilisez une autre adresse.";
    } else if (
      error.code === "over_request_rate_limit" ||
      error.code === "over_email_send_rate_limit"
    ) {
      message = "Trop de tentatives. Réessayez dans quelques minutes.";
    } else {
      console.error("Ajout d'e-mail invité impossible :", error.code);
    }
    return { error: message, email: raw };
  }

  return { notice: "check-email", email: parsed.data };
}

// Étape 2 : e-mail confirmé, il choisit son mot de passe.
export async function setAccountPassword(
  _previous: UpgradeState,
  formData: FormData
): Promise<UpgradeState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  if (user.is_anonymous || !user.email) redirect("/compte/creer");

  const cookieStore = await cookies();
  if (cookieStore.get(UPGRADE_COOKIE)?.value !== user.id) {
    redirect("/compte/commandes");
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Mot de passe invalide." };
  }
  if (password !== confirm) {
    return { error: "Les mots de passe ne correspondent pas." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "weak_password") {
      return { error: "Ce mot de passe est trop faible. Choisissez-en un plus varié." };
    }
    console.error("Mot de passe non enregistré :", error.code);
    return { error: "Impossible d'enregistrer le mot de passe pour le moment." };
  }

  cookieStore.delete(UPGRADE_COOKIE);
  redirect("/compte/commandes?compte=cree");
}
