import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAuthenticatedContext() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function getActiveSemesterContext() {
  const { supabase, user } = await getAuthenticatedContext();
  if (!supabase || !user) {
    return { supabase, user, semester: null };
  }

  const { data: semester } = await supabase
    .from("semesters")
    .select("id, name, setup_payload")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return { supabase, user, semester };
}