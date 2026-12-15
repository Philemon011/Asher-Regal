import type { Metadata } from "next";
import { MomoSettingsForm } from "@/components/admin/momo-settings-form";
import { ScheduleForm } from "@/components/admin/schedule-form";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = { title: "Réglages" };

export default async function AdminSettingsPage() {
  const { supabase } = await requireAdmin("/admin/reglages");

  const [schedule, settings] = await Promise.all([
    supabase
      .from("shop_schedule")
      .select(
        "slot_first_hour, slot_last_hour, slot_step_minutes, min_lead_hours, closed_weekdays"
      )
      .eq("id", true)
      .maybeSingle(),
    supabase
      .from("shop_settings")
      .select("momo_moov_number, momo_mtn_number, momo_account_name")
      .eq("id", true)
      .maybeSingle(),
  ]);

  if (schedule.error || settings.error) {
    console.error(
      "Réglages : lecture impossible :",
      schedule.error?.code ?? settings.error?.code
    );
    throw new Error("Réglages indisponibles");
  }

  const data = schedule.data;
  const momo = settings.data;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Réglages</h1>

      <div className="mt-6">
        <MomoSettingsForm
          initial={{
            moov: momo?.momo_moov_number ?? "",
            mtn: momo?.momo_mtn_number ?? "",
            accountName: momo?.momo_account_name ?? "",
          }}
        />
      </div>

      <div className="mt-8">
        <ScheduleForm
          initial={{
            firstHour: String(data?.slot_first_hour ?? 8),
            lastHour: String(data?.slot_last_hour ?? 22),
            stepMinutes: String(data?.slot_step_minutes ?? 30),
            minLeadHours: String(data?.min_lead_hours ?? 0),
            closedWeekdays: (data?.closed_weekdays as number[] | null) ?? [],
          }}
        />
      </div>

      <p className="mt-8 rounded-3xl border border-dashed border-line p-5 text-sm text-ink-soft">
        <strong className="text-ink">Points de fidélité :</strong> les règles
        seront définies plus tard, avec vous.
      </p>
    </div>
  );
}
