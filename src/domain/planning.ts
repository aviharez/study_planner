import type { TimeRange } from "./schedule";
import type { FocusPeriod } from "./preferences";

export type PriorityWeights = {
  academicLoad: number;
  knowledgeGap: number;
  difficulty: number;
  urgency: number;
  adaptation: number;
};

export type PriorityFactors = {
  academicLoad: number;
  knowledgeGap: number;
  difficulty: number;
  urgency: number;
  adaptation: number;
};

export type PlanningSnapshot = {
  reason: "initial" | "adaptation";
  generatedAt: string;
  planningPeriod: { start: string; end: string };
  weights: PriorityWeights;
  courseFactors: Array<{
    courseId: string;
    name: string;
    factors: PriorityFactors;
    score: number;
  }>;
  availability: TimeRange[];
};

export type StudySessionStatus = "planned" | "completed" | "partial" | "missed";

export type StudySession = {
  id: string;
  sessionKey: string;
  courseId: string;
  courseName: string;
  date: string;      // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  duration: number;  // menit
  status: StudySessionStatus;
  prioritySnapshot: PriorityFactors & { score: number };
  studyMethod?: string;
  studyGoal?: string;
  explanation?: string;
  completedAt?: string;
  sourceSessionId?: string;
  changeReason?: string;
};

export type StudyPlan = {
  id: string;
  remoteId?: string;
  sourcePlanId?: string;
  adaptationReason?: string;
  changeSummary?: Array<{
    sessionKey: string;
    courseId: string;
    courseName: string;
    reason: string;
    sourceSessionId?: string;
  }>;
  generatedAt: string;
  planningPeriod: { start: string; end: string };
  weeklyCapacityMinutes: number;
  capacityPolicy: {
    capacityFactor: number;
    densityFactor: number;
    dailyMaximumMinutes: number;
    maximumSessionDuration: number;
    minimumBreakMinutes: number;
  };
  prioritySnapshot: PlanningSnapshot;
  sessions: StudySession[];
};

// Slot kosong valid yang nanti dipilih oleh LLM
export type ValidStudySlot = {
  slotId: string; // Contoh: "S1", "S2", ...
  week: number;   // 1 sampai 4
  date: string;
  day: string;
  startTime: string;
  endTime: string;
  duration: number;
  period: FocusPeriod;
};