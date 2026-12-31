import type { Course } from "@/domain/course";
import type { AcademicEvent, CourseEvaluation } from "@/domain/evaluation";
import type { PlanningSnapshot, PriorityFactors, PriorityWeights } from "@/domain/planning";
import type { TimeRange } from "@/domain/schedule";

export type PriorityPolicy = Readonly<PriorityWeights> & {
  academicLoadCap: number;
  urgencyHorizonDays: number;
};

// Bobot SAW 4 kriteria sesuai hasil kuesioner mahasiswa (total = 1.0000)
export const DEFAULT_PRIORITY_POLICY: PriorityPolicy = Object.freeze({
  knowledgeGap: 0.2615, // C1: Tingkat Pemahaman (Cost: min / x)
  urgency: 0.2585,      // C2: Urgensi Deadline (Benefit: x / max)
  academicLoad: 0.2217, // C3: Beban SKS (Benefit: x / max)
  difficulty: 0.2583,   // C4: Tingkat Kesulitan (Benefit: x / max)
  urgencyHorizonDays: 30,
  academicLoadCap: 5,
});

export type PriorityEvent = {
  courseId?: string;
  date: string;
  importance: number;
};

export type PriorityCourseInput = {
  courseId: string;
  name: string;
  credits: number;
  understanding?: number;
  difficulty?: number;
  events?: PriorityEvent[];
};

export type PriorityResult = {
  courseId: string;
  name: string;
  factors: PriorityFactors;
  finalScore: number;
};

function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function asDateString(today: string | Date) {
  return typeof today === "string" ? today.slice(0, 10) : today.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function validatePriorityPolicy(
  policy: PriorityPolicy | PriorityWeights = DEFAULT_PRIORITY_POLICY,
) {
  const total =
    policy.knowledgeGap + policy.urgency + policy.academicLoad + policy.difficulty;
  if (Math.abs(total - 1) > 1e-9) throw new Error("Bobot prioritas harus berjumlah 1.");
  if (Object.values(policy).some((value) => typeof value !== "number" || value < 0))
    throw new Error("Bobot prioritas tidak valid.");
  return true;
}

// Nilai mentah urgensi sebelum dinormalisasi antar mata kuliah
export function computeRawUrgency(
  events: PriorityEvent[] = [],
  today: string | Date,
  horizonDays = DEFAULT_PRIORITY_POLICY.urgencyHorizonDays,
) {
  const todayString = asDateString(today);
  return clamp(
    events.reduce((highest, event) => {
      const days = daysBetween(todayString, event.date.slice(0, 10));
      if (days < 0) return highest;
      const proximity = clamp((horizonDays - days) / horizonDays);
      return Math.max(highest, clamp(event.importance / 5) * proximity);
    }, 0),
  );
}

// Menghitung matriks keputusan & normalisasi SAW Klasik (Cost + Benefit) sekaligus
export function calculateSawPriorities(
  inputs: PriorityCourseInput[],
  options: { today: string | Date; policy?: PriorityPolicy } = { today: new Date() },
): PriorityResult[] {
  if (inputs.length === 0) return [];
  const policy = options.policy ?? DEFAULT_PRIORITY_POLICY;
  validatePriorityPolicy(policy);

  // 1. Kumpulkan nilai mentah x_ij untuk semua mata kuliah
  const rawMatrix = inputs.map((item) => ({
    courseId: item.courseId,
    name: item.name,
    understanding: Math.max(1, item.understanding ?? 3), // C1 (Cost)
    urgency: computeRawUrgency(item.events, options.today, policy.urgencyHorizonDays), // C2 (Benefit)
    credits: Math.max(1, item.credits), // C3 (Benefit)
    difficulty: Math.max(1, item.difficulty ?? 3), // C4 (Benefit)
  }));

  // 2. Cari nilai min (untuk Cost) dan max (untuk Benefit) per kriteria
  const minUnderstanding = Math.min(...rawMatrix.map((row) => row.understanding));
  const maxUrgency = Math.max(...rawMatrix.map((row) => row.urgency));
  const maxCredits = Math.max(...rawMatrix.map((row) => row.credits));
  const maxDifficulty = Math.max(...rawMatrix.map((row) => row.difficulty));

  // 3. Normalisasi r_ij & hitung nilai preferensi V_i
  const results: PriorityResult[] = rawMatrix.map((row) => {
    const factors: PriorityFactors = {
      knowledgeGap: clamp(minUnderstanding / row.understanding), // Cost: min / x
      urgency: maxUrgency > 0 ? clamp(row.urgency / maxUrgency) : 0, // Benefit: x / max
      academicLoad: clamp(row.credits / maxCredits), // Benefit: x / max
      difficulty: clamp(row.difficulty / maxDifficulty), // Benefit: x / max
    };

    const finalScore =
      factors.knowledgeGap * policy.knowledgeGap +
      factors.urgency * policy.urgency +
      factors.academicLoad * policy.academicLoad +
      factors.difficulty * policy.difficulty;

    return {
      courseId: row.courseId,
      name: row.name,
      factors,
      finalScore,
    };
  });

  // 4. Urutkan dari skor V_i tertinggi ke terendah
  return results.sort((a, b) => {
    const diff = b.finalScore - a.finalScore;
    if (Math.abs(diff) > 1e-9) return diff;
    return a.name.localeCompare(b.name) || a.courseId.localeCompare(b.courseId);
  });
}

export function buildPlanningSnapshot(
  data: {
    courses: Course[];
    evaluations: Record<string, CourseEvaluation>;
    academicEvents: AcademicEvent[];
    availability: TimeRange[];
  },
  options: {
    today: string | Date;
    reason?: "initial" | "adaptation";
    policy?: PriorityPolicy;
  },
): PlanningSnapshot {
  const policy = options.policy ?? DEFAULT_PRIORITY_POLICY;
  const today = asDateString(options.today);

  const ranked = calculateSawPriorities(
    data.courses.map((course) => ({
      courseId: course.id,
      name: course.name,
      credits: course.credits,
      understanding: data.evaluations[course.id]?.understanding,
      difficulty: data.evaluations[course.id]?.difficulty,
      events: data.academicEvents
        .filter((event) => event.courseId === course.id)
        .map((event) => ({
          date: event.date,
          importance: event.importance,
          courseId: event.courseId,
        })),
    })),
    { today, policy },
  );

  const generated = new Date(`${today}T00:00:00Z`);
  const end = new Date(generated);
  end.setUTCDate(end.getUTCDate() + 27);

  return {
    reason: options.reason ?? "initial",
    generatedAt:
      typeof options.today === "string" ? `${today}T00:00:00.000Z` : options.today.toISOString(),
    planningPeriod: { start: today, end: end.toISOString().slice(0, 10) },
    weights: {
      knowledgeGap: policy.knowledgeGap,
      urgency: policy.urgency,
      academicLoad: policy.academicLoad,
      difficulty: policy.difficulty,
    },
    courseFactors: ranked.map((result) => ({
      courseId: result.courseId,
      name: result.name,
      factors: result.factors,
      score: result.finalScore,
    })),
    availability: data.availability,
  };
}