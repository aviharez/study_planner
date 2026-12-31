import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanningSnapshot, StudyPlan } from "@/domain/planning";

export async function saveGeneratedPlanToDatabase(
  supabase: SupabaseClient,
  params: {
    semesterId: string;
    userId: string;
    snapshot: PlanningSnapshot;
    plan: StudyPlan;
    setupPayload: Record<string, unknown>;
  },
): Promise<{ ok: true; remotePlanId: string } | { ok: false; message: string }> {
  const { semesterId, userId, snapshot, plan, setupPayload } = params;

  // 1. Selalu pastikan ID semester aktif terbaru dari database (mencegah state client basi)
  let activeSemesterId = semesterId;
  const { data: activeRow } = await supabase
    .from("semesters")
    .select("id")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (activeRow?.id) {
    activeSemesterId = activeRow.id;
  }

  if (!activeSemesterId) {
    return { ok: false, message: "Semester aktif tidak ditemukan. Coba muat ulang halaman." };
  }

  // 2. Simpan snapshot skor SAW ke planning_snapshots memakai activeSemesterId
  const snapshotResult = await supabase.from("planning_snapshots").insert({
    user_id: userId,
    semester_id: activeSemesterId,
    reason: snapshot.reason,
    priority_weights: snapshot.weights,
    course_factors: snapshot.courseFactors,
    availability_snapshot: snapshot.availability,
    planning_period_start: snapshot.planningPeriod.start,
    planning_period_end: snapshot.planningPeriod.end,
    generated_at: snapshot.generatedAt,
  });

  if (snapshotResult.error) {
    return { ok: false, message: "Snapshot prioritas belum berhasil disimpan." };
  }

  // 3. Simpan study_plans + study_sessions + update semesters secara atomik via RPC
  const stored = await supabase.rpc("replace_active_study_plan", {
    p_semester_id: activeSemesterId,
    p_plan: plan,
    p_setup_payload: setupPayload,
    p_source_plan_id: null,
  });

  if (stored.error || !stored.data) {
    return {
      ok: false,
      message: stored.error?.message || "Rencana belajar belum berhasil disimpan ke database.",
    };
  }

  return { ok: true, remotePlanId: String(stored.data) };
}

export async function acknowledgeStudyPlan(
  supabase: SupabaseClient,
  params: {
    semesterId: string;
    userId: string;
    planId: string;
    setupPayload: Record<string, unknown>;
  },
): Promise<{ ok: true; acknowledgedAt: string } | { ok: false; message: string }> {
  const acknowledgedAt = new Date().toISOString();

  // 1. Tandai di study_plans bahwa user sudah menyetujui preview
  const planUpdated = await supabase
    .from("study_plans")
    .update({ preview_acknowledged_at: acknowledgedAt, updated_at: acknowledgedAt })
    .eq("id", params.planId)
    .eq("user_id", params.userId)
    .eq("semester_id", params.semesterId)
    .eq("status", "active");

  if (planUpdated.error) {
    return { ok: false, message: "Konfirmasi rencana belum berhasil disimpan." };
  }

  // 2. Catat juga di semesters.setup_payload
  const semesterUpdated = await supabase
    .from("semesters")
    .update({
      setup_payload: { ...params.setupPayload, previewAcknowledgedAt: acknowledgedAt },
      updated_at: acknowledgedAt,
    })
    .eq("id", params.semesterId)
    .eq("user_id", params.userId);

  if (semesterUpdated.error) {
    return { ok: false, message: "Status semester belum berhasil diperbarui." };
  }

  return { ok: true, acknowledgedAt };
}