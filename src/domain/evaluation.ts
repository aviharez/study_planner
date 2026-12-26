export const ACADEMIC_EVENT_TYPES = [
  "Tugas",
  "Kuis",
  "UTS",
  "UAS",
  "Presentasi",
  "Proyek",
  "Lainnya",
] as const;

export type AcademicEventType = (typeof ACADEMIC_EVENT_TYPES)[number];

export type CourseEvaluation = {
  understanding: number; // 1 sampai 5
  difficulty: number;    // 1 sampai 5
};

export type AcademicEvent = {
  id: string;
  courseId: string;
  type: AcademicEventType;
  title: string;
  date: string; // format "YYYY-MM-DD"
  importance: 1 | 2 | 3 | 4 | 5;
  notes: string;
};