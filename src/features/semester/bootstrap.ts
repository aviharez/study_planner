import type { SupabaseClient } from "@supabase/supabase-js";

export type ActiveSemesterRow = {
  id: string;
  setup_payload: unknown;
  started_at?: string | null;
};

// Mencegah request ganda saat React StrictMode / event login berjalan bersamaan
const inflightByUser = new Map<string, Promise<ActiveSemesterRow | null>>();

export async function upsertProfileTimezone(
  supabase: SupabaseClient,
  userId: string,
  timezone: string,
) {
  await supabase.from("profiles").upsert({
    id: userId,
    timezone,
    updated_at: new Date().toISOString(),
  });
}

export async function ensureActiveSemester(
  supabase: SupabaseClient,
  userId: string,
): Promise<ActiveSemesterRow | null> {
  const running = inflightByUser.get(userId);
  if (running) return running;

  const task = (async (): Promise<ActiveSemesterRow | null> => {
    // 1. Cek apakah sudah ada semester aktif
    const { data: existing } = await supabase
      .from("semesters")
      .select("id, setup_payload, started_at")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.id) return existing;

    // 2. Jika belum ada, panggil RPC ensure_active_semester (aman dari race condition)
    const year = new Date().getFullYear();
    const defaultName = `Ganjil ${year}/${year + 1}`;
    const rpc = await supabase.rpc("ensure_active_semester", {
      p_name: defaultName,
      p_setup_payload: {},
    });

    if (rpc.error || !rpc.data) return null;

    const { data: created } = await supabase
      .from("semesters")
      .select("id, setup_payload, started_at")
      .eq("id", String(rpc.data))
      .eq("user_id", userId)
      .maybeSingle();

    return created ?? { id: String(rpc.data), setup_payload: {}, started_at: null };
  })();

  inflightByUser.set(userId, task);
  try {
    return await task;
  } finally {
    inflightByUser.delete(userId);
  }
}

export async function updateSemesterSetupPayload(
  supabase: SupabaseClient,
  semesterId: string,
  userId: string,
  patch: Record<string, unknown>,
) {
  const { data: current } = await supabase
    .from("semesters")
    .select("setup_payload")
    .eq("id", semesterId)
    .eq("user_id", userId)
    .maybeSingle();

  const merged = {
    ...(current?.setup_payload && typeof current.setup_payload === "object"
      ? current.setup_payload
      : {}),
    ...patch,
  };

  await supabase
    .from("semesters")
    .update({
      setup_payload: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("id", semesterId)
    .eq("user_id", userId);
}