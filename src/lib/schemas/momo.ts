import { z } from "zod";

export type MomoValues = {
  moov: string;
  mtn: string;
  accountName: string;
};

export type MomoFormState = {
  error?: string;
  success?: string;
  fieldErrors?: Partial<Record<keyof MomoValues, string>>;
  values?: MomoValues;
} | null;

// Vide = numéro non proposé aux clients.
// Sinon : chiffres, espaces et un « + » au début ; 8 à 13 chiffres en tout.
const phone = z
  .string()
  .trim()
  .max(25, "25 caractères maximum.")
  .refine(
    (value) => value === "" || /^\+?[0-9 ]+$/.test(value),
    "Chiffres et espaces uniquement (un « + » au début est accepté)."
  )
  .refine((value) => {
    if (value === "") return true;
    const digits = value.replace(/\D/g, "").length;
    return digits >= 8 && digits <= 13;
  }, "Numéro incomplet ou trop long.")
  .transform((value) => value.replace(/\s+/g, " "));

const momoSchema = z
  .object({
    moov: phone,
    mtn: phone,
    accountName: z.string().trim().max(60, "60 caractères maximum."),
  })
  .refine((data) => data.moov !== "" || data.mtn !== "", {
    path: ["moov"],
    message: "Indiquez au moins un numéro, sinon les clients ne pourront pas payer.",
  });

export type MomoInput = z.output<typeof momoSchema>;

export function parseMomoForm(
  formData: FormData
):
  | { ok: true; data: MomoInput; values: MomoValues }
  | { ok: false; state: MomoFormState } {
  const values: MomoValues = {
    moov: String(formData.get("moov") ?? ""),
    mtn: String(formData.get("mtn") ?? ""),
    accountName: String(formData.get("accountName") ?? ""),
  };

  const parsed = momoSchema.safeParse(values);
  if (parsed.success) return { ok: true, data: parsed.data, values };

  const flat = z.flattenError(parsed.error).fieldErrors as Record<
    string,
    string[] | undefined
  >;
  const fieldErrors: NonNullable<MomoFormState>["fieldErrors"] = {};
  for (const [key, messages] of Object.entries(flat)) {
    if (messages?.[0]) fieldErrors[key as keyof MomoValues] = messages[0];
  }
  return { ok: false, state: { fieldErrors, values } };
}
