import "server-only";
import type { MomoNumbers } from "@/lib/payment";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Numéros Momo de la boutique (lisibles par tout client connecté).
export async function getMomoNumbers(supabase: Supabase): Promise<MomoNumbers> {
  const { data, error } = await supabase.rpc("get_payment_numbers");

  if (error) {
    console.error("Numéros Momo : lecture impossible :", error.code);
    return { moov: "", mtn: "", accountName: "" };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { moov?: string; mtn?: string; account_name?: string }
    | null
    | undefined;

  return {
    moov: row?.moov?.trim() ?? "",
    mtn: row?.mtn?.trim() ?? "",
    accountName: row?.account_name?.trim() ?? "",
  };
}
