"use server";

import * as webpush from "web-push";
import { z } from "zod";
import { getAuthenticatedContext } from "@/server/auth";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
  leadMinutes: z.union([z.literal(5), z.literal(10), z.literal(60)]).optional(),
  notifyAgendas: z.boolean().optional(),
});

export async function getNotificationSettings() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!supabase || !user) return { active: false, leadMinutes: 10, notifyAgendas: true };

  const { data } = await supabase
    .from("push_subscriptions")
    .select("id, lead_minutes, notify_agendas")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    active: Boolean(data?.id),
    leadMinutes: (data?.lead_minutes as 5 | 10 | 15) ?? 10,
    notifyAgendas: data?.notify_agendas ?? true,
  };
}

export async function savePushSubscription(input: unknown) {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Data notifikasi belum valid." };
  }

  const { supabase, user } = await getAuthenticatedContext();
  if (!supabase || !user) return { ok: false, message: "Masuk terlebih dahulu." };

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
      lead_minutes: parsed.data.leadMinutes ?? 10,
      notify_agendas: parsed.data.notifyAgendas ?? true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,endpoint" },
  );

  if (error) return { ok: false, message: "Gagal menyimpan pengaturan notifikasi." };
  return { ok: true, message: "Pengingat belajar diaktifkan di perangkat ini." };
}

export async function updateNotificationPreferences(input: {
  leadMinutes: 5 | 10 | 15;
  notifyAgendas: boolean;
}) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!supabase || !user) return { ok: false, message: "Masuk terlebih dahulu." };

  const { error } = await supabase
    .from("push_subscriptions")
    .update({
      lead_minutes: input.leadMinutes,
      notify_agendas: input.notifyAgendas,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  if (error) return { ok: false, message: "Gagal memperbarui aturan pengingat." };
  return { ok: true, message: "Pengaturan pengingat disimpan." };
}

export async function removePushSubscription(endpoint: string | null) {
  const { supabase, user } = await getAuthenticatedContext();
  if (!supabase || !user) return { ok: false, message: "Masuk terlebih dahulu." };

  let query = supabase.from("push_subscriptions").delete().eq("user_id", user.id);
  if (endpoint) query = query.eq("endpoint", endpoint);
  await query;

  return { ok: true, message: "Pengingat perangkat dimatikan." };
}
