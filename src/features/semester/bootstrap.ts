import type { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { SupabaseClient } from "@supabase/supabase-js";

export type BrowserSupabase = NonNullable<ReturnType<typeof createSupabaseBrowserClient>>;

// Sumber referensi: src/features/semester/lifecycle.ts (baris 4-26)
const SEMESTER_NAME = /^(Ganjil|Genap)\s+(\d{4})\/(\d{4})$/;

function nextFromName(name: string) {
  const match = SEMESTER_NAME.exec(name);
  if (!match) return null;
  const start = Number(match[2]);
  const end = Number(match[3]);
  return match[1] === "Ganjil" ? `Genap ${start}/${end}` : `Ganjil ${start + 1}/${end + 1}`;
}

export function nextSemesterName(
  previousName?: string,
  existingNames: Iterable<string> = [],
  fallbackYear = new Date().getFullYear(),
) {
  const names = new Set(existingNames);
  let candidate = nextFromName(previousName ?? "") ?? `Ganjil ${fallbackYear}/${fallbackYear + 1}`;
  while (names.has(candidate)) {
    candidate = nextFromName(candidate) ?? `Ganjil ${fallbackYear + 1}/${fallbackYear + 2}`;
  }
  return candidate;
}

// 1) Sumber referensi: src/features/onboarding/persistence.ts (baris 121-132)
export async function upsertProfileTimezone(
  supabase: BrowserSupabase,
  userId: string,
  timezone: string,
) {
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    timezone,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("Gagal menyimpan profil:", error.message);
  }
}

// 2) Sumber referensi: src/features/onboarding/persistence.ts (baris 12-52)
export async function ensureActiveSemester(
  supabase: BrowserSupabase,
  userId: string,
) {
  // Cek apakah sudah ada semester aktif
  const { data: active } = await supabase
    .from("semesters")
    .select("id, name, setup_payload, started_at")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (active?.id) return active;

  // Ambil daftar nama semester yang sudah ada agar tidak bentrok constraint unique(user_id, name)
  const { data: existing } = await supabase
    .from("semesters")
    .select("name")
    .eq("user_id", userId);

  const name = nextSemesterName(
    undefined,
    (existing ?? []).map((row) => row.name),
    new Date().getFullYear(),
  );

  // PILIHAN A: Pakai ini JIKA kamu SUDAH menjalankan SQL RPC `start_new_semester` di Supabase
  const created = await supabase.rpc("start_new_semester", {
    p_name: name,
    p_setup_payload: {},
  });
  if (created.error || !created.data) return null;

  const { data: createdSemester } = await supabase
    .from("semesters")
    .select("id, name, setup_payload, started_at")
    .eq("id", created.data)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  return createdSemester;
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

  const { error } = await supabase
    .from("semesters")
    .update({
      setup_payload: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("id", semesterId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}