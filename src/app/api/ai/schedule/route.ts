import { NextResponse } from "next/server";
import { z } from "zod";
import type { StudyPlan } from "@/domain/planning";
import {
  applyFallbackEnrichments,
  validateAndBuildSessions,
  type LlmScheduleInput,
} from "@/features/ai/provider";
import { buildPlanningSnapshot } from "@/features/planning/priority";
import { buildValidStudySlots, generateStudyPlan } from "@/features/planning/scheduling";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GroqAiProvider } from "@/server/ai/groq";

const requestSchema = z.object({
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  courses: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      credits: z.number().int().min(1).max(12),
    }),
  ).min(1),
  availability: z.array(
    z.object({
      id: z.string(),
      day: z.string(),
      start: z.string(),
      end: z.string(),
    }),
  ).min(1),
  classSchedules: z.record(
    z.string(),
    z.array(
      z.object({
        id: z.string(),
        day: z.string(),
        start: z.string(),
        end: z.string(),
      }),
    ),
  ),
  habits: z.object({
    focusPeriods: z.array(z.enum(["Pagi", "Siang", "Sore", "Malam"])).min(1),
    focusDuration: z.number().int().min(15).max(180),
    activityDensity: z.enum([
      "Sangat Longgar",
      "Cukup Longgar",
      "Seimbang",
      "Padat",
      "Sangat Padat",
    ]),
    procrastination: z.enum(["Jarang", "Kadang-kadang", "Sering", "Sangat Sering"]),
  }),
  evaluations: z.record(
    z.string(),
    z.object({
      understanding: z.number().int().min(1).max(5),
      difficulty: z.number().int().min(1).max(5),
    }),
  ),
  academicEvents: z.array(
    z.object({
      id: z.string(),
      courseId: z.string(),
      type: z.enum(["Tugas", "Kuis", "UTS", "UAS", "Presentasi", "Proyek", "Lainnya"]),
      title: z.string(),
      date: z.string(),
      importance: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
      notes: z.string(),
    }),
  ),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ message: "Layanan akun belum tersedia." }, { status: 503 });
  }
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ message: "Kamu perlu masuk terlebih dahulu." }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Data penyusunan jadwal belum valid." }, { status: 400 });
  }

  const input = parsed.data;
  const snapshot = buildPlanningSnapshot(
    {
      courses: input.courses,
      evaluations: input.evaluations,
      academicEvents: input.academicEvents,
      availability: input.availability,
    },
    { today: input.today },
  );

  const slotsInfo = buildValidStudySlots({
    availability: input.availability,
    classSchedules: input.classSchedules,
    focusDuration: input.habits.focusDuration,
    activityDensity: input.habits.activityDensity,
    procrastination: input.habits.procrastination,
    today: input.today,
  });

  // Susun cadangan deterministik sebagai baseline & fallback
  const fallbackRaw = generateStudyPlan({
    courses: input.courses,
    availability: input.availability,
    classSchedules: input.classSchedules,
    focusPeriods: input.habits.focusPeriods,
    focusDuration: input.habits.focusDuration,
    activityDensity: input.habits.activityDensity,
    procrastination: input.habits.procrastination,
    academicEvents: input.academicEvents,
    snapshot,
    today: input.today,
  });
  const fallbackPlan: StudyPlan = {
    ...fallbackRaw,
    sessions: applyFallbackEnrichments(fallbackRaw.sessions),
  };

  if (slotsInfo.slots.length === 0 || slotsInfo.capacity.weeklyCapacityMinutes < 15) {
    return NextResponse.json({
      ok: true,
      source: "fallback" as const,
      fallbackReason: "Slot tersedia terlalu sedikit untuk disusun LLM.",
      snapshot,
      plan: fallbackPlan,
    });
  }

  const sampleDuration = slotsInfo.slots[0]?.duration || input.habits.focusDuration;
  const maxSessionsPerWeek = Math.max(
    1,
    Math.floor(slotsInfo.capacity.weeklyCapacityMinutes / sampleDuration),
  );

  const llmInput: LlmScheduleInput = {
    courses: snapshot.courseFactors.map((factor) => {
      const course = input.courses.find((c) => c.id === factor.courseId)!;
      return {
        courseId: factor.courseId,
        name: factor.name,
        credits: course.credits,
        priorityScore: Number(factor.score.toFixed(3)),
        knowledgeGap: Number(factor.factors.knowledgeGap.toFixed(2)),
        difficulty: Number(factor.factors.difficulty.toFixed(2)),
        urgency: Number(factor.factors.urgency.toFixed(2)),
      };
    }),
    habits: input.habits,
    upcomingEvents: input.academicEvents.map((e) => ({
      courseId: e.courseId,
      type: e.type,
      title: e.title,
      date: e.date,
      importance: e.importance,
    })),
    constraints: {
      weeklyCapacityMinutes: slotsInfo.capacity.weeklyCapacityMinutes,
      dailyMaximumMinutes: slotsInfo.policy.dailyMaximumMinutes,
      maxSessionsPerWeek,
    },
    availableSlots: slotsInfo.slots,
  };

  try {
    const llmResult = await new GroqAiProvider().scheduleStudySessions(llmInput);
    const validated = validateAndBuildSessions(llmInput, llmResult, snapshot);

    if (!validated.ok) {
      console.warn("[AI Schedule Fallback]:", validated.reason);
      return NextResponse.json({
        ok: true,
        source: "fallback" as const,
        fallbackReason: validated.reason,
        snapshot,
        plan: fallbackPlan,
      });
    }

    const llmPlan: StudyPlan = {
      ...fallbackPlan,
      sessions: validated.sessions,
    };

    return NextResponse.json({
      ok: true,
      source: "llm" as const,
      snapshot,
      plan: llmPlan,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Groq API error";
    console.warn("[AI Schedule Error Fallback]:", reason);
    return NextResponse.json({
      ok: true,
      source: "fallback" as const,
      fallbackReason: reason,
      snapshot,
      plan: fallbackPlan,
    });
  }
}