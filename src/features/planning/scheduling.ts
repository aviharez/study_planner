import type { Course } from "@/domain/course";
import type { AcademicEvent } from "@/domain/evaluation";
import type {
  PlanningSnapshot,
  StudyPlan,
  StudySession,
  ValidStudySlot,
} from "@/domain/planning";
import type { ActivityDensity, FocusPeriod } from "@/domain/preferences";
import type { TimeRange } from "@/domain/schedule";

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

export const DEFAULT_SCHEDULING_POLICY = Object.freeze({
  capacityFactor: 0.65,
  densityFactors: {
    "Sangat Longgar": 0.8,
    "Cukup Longgar": 0.7,
    Seimbang: 0.6,
    Padat: 0.45,
    "Sangat Padat": 0.3,
  } satisfies Record<ActivityDensity, number>,
  procrastinationFactors: {
    Jarang: 1,
    "Kadang-kadang": 0.95,
    Sering: 0.9,
    "Sangat Sering": 0.8,
  },
  dailyMaximumMinutes: 180,
  maximumSessionDuration: 90,
  minimumBreakMinutes: 15,
  horizonDays: 28,
});

export type SchedulingPolicy = {
  capacityFactor: number;
  densityFactors: Record<ActivityDensity, number>;
  procrastinationFactors: Record<string, number>;
  dailyMaximumMinutes: number;
  maximumSessionDuration: number;
  minimumBreakMinutes: number;
  horizonDays: number;
};

export type SchedulingInput = {
  courses: Course[];
  availability: TimeRange[];
  classSchedules: Record<string, TimeRange[]>;
  focusPeriods: FocusPeriod[];
  focusDuration: number;
  activityDensity: ActivityDensity;
  procrastination?: string;
  academicEvents: AcademicEvent[];
  snapshot: PlanningSnapshot;
  today: string | Date;
  preservedSessions?: StudySession[];
  capacityMultiplier?: number;
  policy?: Partial<SchedulingPolicy>;
};

export type WeeklyCapacity = {
  availableMinutes: number;
  densityFactor: number;
  procrastinationFactor: number;
  capacityFactor: number;
  weeklyCapacityMinutes: number;
};

type Candidate = {
  date: string;
  day: string;
  startTime: string;
  endTime: string;
  duration: number;
};

function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function dateString(value: string | Date) {
  return typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

function dateAtUtc(value: string) {
  return new Date(`${value}T00:00:00Z`);
}

function addDays(value: string, days: number) {
  const date = dateAtUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function minutes(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return NaN;
  const result = Number(match[1]) * 60 + Number(match[2]);
  return result >= 0 && result <= 1439 ? result : NaN;
}

function timeString(value: number) {
  return `${Math.floor(value / 60)
    .toString()
    .padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}

function overlaps(startA: number, endA: number, startB: number, endB: number) {
  return startA < endB && startB < endA;
}

function dayForDate(date: string) {
  return DAY_NAMES[dateAtUtc(date).getUTCDay()];
}

function periodAt(startTime: string): FocusPeriod {
  const hour = Math.floor(minutes(startTime) / 60);
  if (hour < 12) return "Pagi";
  if (hour < 15) return "Siang";
  if (hour < 18) return "Sore";
  return "Malam";
}

function weekOffset(start: string, date: string) {
  return Math.floor((dateAtUtc(date).getTime() - dateAtUtc(start).getTime()) / 86_400_000 / 7);
}

function mergeAvailability(availability: TimeRange[]) {
  const merged: TimeRange[] = [];
  for (const day of new Set(availability.map((range) => range.day))) {
    const ranges = availability
      .filter((range) => range.day === day)
      .map((range) => ({
        ...range,
        startMinutes: minutes(range.start),
        endMinutes: minutes(range.end),
      }))
      .filter(
        (range) =>
          Number.isFinite(range.startMinutes) &&
          Number.isFinite(range.endMinutes) &&
          range.startMinutes < range.endMinutes,
      )
      .sort((a, b) => a.startMinutes - b.startMinutes);

    for (const range of ranges) {
      const previous = merged.at(-1);
      if (previous?.day === day && minutes(previous.end) >= range.startMinutes) {
        if (range.endMinutes > minutes(previous.end)) previous.end = timeString(range.endMinutes);
      } else {
        merged.push({ id: range.id, day, start: range.start, end: range.end });
      }
    }
  }
  return merged;
}

// Waktu belajar yang benar-benar bisa dipakai: waktu tersedia dikurangi jam kuliah di hari yang sama
export function removeClassConflicts(
  availability: TimeRange[],
  classSchedules: Record<string, TimeRange[]>,
): TimeRange[] {
  const classes = Object.values(classSchedules).flat();
  return mergeAvailability(availability).flatMap((range) => {
    const busy = classes
      .filter((item) => item.day === range.day)
      .map((item) => ({ start: minutes(item.start), end: minutes(item.end) }))
      .filter((item) => Number.isFinite(item.start) && Number.isFinite(item.end));
    return subtractBusyIntervals(
      { start: minutes(range.start), end: minutes(range.end) },
      busy,
    ).map((piece, index) => ({
      id: `${range.id}-${index}`,
      day: range.day,
      start: timeString(piece.start),
      end: timeString(piece.end),
    }));
  });
}

export function resolveSchedulingPolicy(policy: Partial<SchedulingPolicy> = {}): SchedulingPolicy {
  return {
    ...DEFAULT_SCHEDULING_POLICY,
    ...policy,
    densityFactors: { ...DEFAULT_SCHEDULING_POLICY.densityFactors, ...policy.densityFactors },
    procrastinationFactors: {
      ...DEFAULT_SCHEDULING_POLICY.procrastinationFactors,
      ...policy.procrastinationFactors,
    },
  };
}

export function calculateWeeklyCapacity(
  availability: TimeRange[],
  activityDensity: ActivityDensity,
  procrastination = "Kadang-kadang",
  policy: Partial<SchedulingPolicy> = {},
): WeeklyCapacity {
  const resolved = resolveSchedulingPolicy(policy);
  const availableMinutes = mergeAvailability(availability).reduce(
    (total, range) => total + Math.max(0, minutes(range.end) - minutes(range.start)),
    0,
  );
  // Sisakan 20% waktu luang sebagai ruang istirahat/transisi agar tidak 100% padat
  const bufferFactor = 0.8;
  const weeklyCapacityMinutes = Math.floor(availableMinutes * bufferFactor);

  return {
    availableMinutes,
    densityFactor: resolved.densityFactors[activityDensity] ?? 0.6,
    procrastinationFactor: resolved.procrastinationFactors[procrastination] ?? 0.95,
    capacityFactor: bufferFactor,
    weeklyCapacityMinutes,
  };
}

function sessionOverlaps(candidate: Candidate, session: StudySession) {
  return (
    candidate.date === session.date &&
    overlaps(
      minutes(candidate.startTime),
      minutes(candidate.endTime),
      minutes(session.startTime),
      minutes(session.endTime),
    )
  );
}

function sessionTooClose(candidate: Candidate, session: StudySession, minimumBreak: number) {
  if (candidate.date !== session.date) return false;
  const candidateStart = minutes(candidate.startTime);
  const candidateEnd = minutes(candidate.endTime);
  const sessionStart = minutes(session.startTime);
  const sessionEnd = minutes(session.endTime);
  return candidateStart < sessionStart
    ? candidateEnd + minimumBreak > sessionStart
    : sessionEnd + minimumBreak > candidateStart;
}

// Helper baru: memotong rentang [start, end] dengan daftar blok terpakai (kuliah / preserved)
function subtractBusyIntervals(
  freeRange: { start: number; end: number },
  busyIntervals: Array<{ start: number; end: number }>,
) {
  let intervals = [freeRange];
  for (const busy of busyIntervals) {
    intervals = intervals.flatMap((current) => {
      if (busy.end <= current.start || busy.start >= current.end) return [current];
      const pieces: Array<{ start: number; end: number }> = [];
      if (busy.start > current.start) pieces.push({ start: current.start, end: busy.start });
      if (busy.end < current.end) pieces.push({ start: busy.end, end: current.end });
      return pieces;
    });
  }
  return intervals;
}

function createCandidates(
  start: string,
  duration: number,
  availability: TimeRange[],
  classSchedules: Record<string, TimeRange[]>,
  preserved: StudySession[],
  minimumBreak: number,
  horizonDays: number,
) {
  const classes = Object.values(classSchedules).flat();
  const candidates: Candidate[] = [];
  const merged = mergeAvailability(availability);
  // Batas bawah 30 menit, kecuali durasi fokus yang dipilih memang lebih pendek (25 menit)
  const minimumUsefulSlot = Math.min(30, duration);

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const date = addDays(start, offset);
    const day = dayForDate(date);

    // Kumpulkan semua jam sibuk pada tanggal/hari ini (jadwal kuliah + preserved + jeda)
    const busyToday = [
      ...classes
        .filter((fixed) => fixed.day === day)
        .map((fixed) => ({
          start: minutes(fixed.start),
          end: minutes(fixed.end),
        })),
      ...preserved
        .filter((session) => session.date === date)
        .map((session) => ({
          start: minutes(session.startTime) - minimumBreak,
          end: minutes(session.endTime) + minimumBreak,
        })),
    ].filter((item) => Number.isFinite(item.start) && Number.isFinite(item.end));

    for (const range of merged.filter((item) => item.day === day)) {
      const freePieces = subtractBusyIntervals(
        { start: minutes(range.start), end: minutes(range.end) },
        busyToday,
      );

      for (const piece of freePieces) {
        let cursor = piece.start;
        while (piece.end - cursor >= minimumUsefulSlot) {
          // Pakai durasi penuh kalau muat, atau pakai sisa waktu yang ada (kelipatan 5 menit)
          const rawSlotLength = Math.min(duration, piece.end - cursor);
          const slotDuration = Math.floor(rawSlotLength / 5) * 5;
          if (slotDuration < minimumUsefulSlot) break;

          candidates.push({
            date,
            day,
            startTime: timeString(cursor),
            endTime: timeString(cursor + slotDuration),
            duration: slotDuration,
          });
          cursor += slotDuration + minimumBreak;
        }
      }
    }
  }
  return candidates;
}

// === UNTUK OPSI 1: Menghasilkan slot kosong valid ber-ID (S1, S2, ...) untuk LLM ===
export function buildValidStudySlots(input: {
  availability: TimeRange[];
  classSchedules: Record<string, TimeRange[]>;
  focusDuration: number;
  activityDensity: ActivityDensity;
  procrastination?: string;
  today: string | Date;
  preservedSessions?: StudySession[];
  policy?: Partial<SchedulingPolicy>;
}) {
  const policy = resolveSchedulingPolicy(input.policy);
  const start = dateString(input.today);
  const end = addDays(start, policy.horizonDays - 1);
  const preferredDuration = Math.min(
    policy.maximumSessionDuration,
    Math.max(15, Math.round(input.focusDuration / 5) * 5),
  );
  const capacity = calculateWeeklyCapacity(
    removeClassConflicts(input.availability, input.classSchedules),
    input.activityDensity,
    input.procrastination,
    policy,
  );
  const preserved = [...(input.preservedSessions ?? [])];

  let candidates = createCandidates(
    start,
    preferredDuration,
    input.availability,
    input.classSchedules,
    preserved,
    policy.minimumBreakMinutes,
    policy.horizonDays,
  );

  // Jika durasi fokus terlalu panjang untuk slot user yang sempit, turunkan ke 30 menit
  if (candidates.length === 0 && preferredDuration > 30) {
    candidates = createCandidates(
      start,
      30,
      input.availability,
      input.classSchedules,
      preserved,
      policy.minimumBreakMinutes,
      policy.horizonDays,
    );
  }

  const slots: ValidStudySlot[] = candidates.map((candidate, index) => ({
    slotId: `S${index + 1}`,
    week: weekOffset(start, candidate.date) + 1,
    date: candidate.date,
    day: candidate.day,
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    duration: candidate.duration,
    period: periodAt(candidate.startTime),
  }));

  // Kapasitas tidak boleh lebih besar dari total menit slot yang benar-benar ada dalam seminggu
  const slotMinutesByWeek = new Map<number, number>();
  for (const slot of slots) {
    slotMinutesByWeek.set(slot.week, (slotMinutesByWeek.get(slot.week) ?? 0) + slot.duration);
  }
  const realWeeklyMinutes = Math.max(0, ...slotMinutesByWeek.values());

  return {
    planningPeriod: { start, end },
    capacity: {
      ...capacity,
      weeklyCapacityMinutes: Math.min(capacity.weeklyCapacityMinutes, realWeeklyMinutes),
    },
    policy,
    slots,
  };
}

// === CADANGAN (FALLBACK): Generator deterministik jika LLM error / melanggar constraint ===
function nearestDeadline(events: AcademicEvent[], courseId: string, date: string) {
  return events
    .filter((event) => event.courseId === courseId && event.date >= date)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}

function candidateScore(
  candidate: Candidate,
  course: PlanningSnapshot["courseFactors"][number],
  assigned: StudySession[],
  input: SchedulingInput,
) {
  let score = course.score;
  if (
    assigned.some(
      (session) => session.courseId === course.courseId && session.date === candidate.date,
    )
  )
    score -= 0.45;

  const lastSession = assigned
    .filter((session) => session.courseId === course.courseId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (lastSession && lastSession.date === addDays(candidate.date, -1)) score -= 0.2;

  if (input.focusPeriods.includes(periodAt(candidate.startTime))) score += course.score * 0.12;

  const deadline = nearestDeadline(input.academicEvents, course.courseId, candidate.date);
  if (deadline) {
    const days = Math.round(
      (dateAtUtc(deadline.date).getTime() - dateAtUtc(candidate.date).getTime()) / 86_400_000,
    );
    if (days <= 7) score += deadline.importance / 20;
    else if (days <= 14) score += deadline.importance / 40;
  }
  return score;
}

function appendSession(
  assigned: StudySession[],
  candidate: Candidate,
  course: Course,
  factor: PlanningSnapshot["courseFactors"][number],
) {
  const sessionKey = `session-${candidate.date}-${candidate.startTime.replace(":", "")}-${course.id}`;
  assigned.push({
    id: sessionKey,
    sessionKey,
    courseId: course.id,
    courseName: course.name,
    date: candidate.date,
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    duration: candidate.duration,
    status: "planned",
    prioritySnapshot: { ...factor.factors, score: factor.score },
  });
}

export function generateStudyPlan(input: SchedulingInput): StudyPlan {
  const policy = resolveSchedulingPolicy(input.policy);
  const start = dateString(input.today);
  const end = addDays(start, policy.horizonDays - 1);
  const preferredDuration = Math.min(
    policy.maximumSessionDuration,
    Math.max(15, Math.round(input.focusDuration / 5) * 5),
  );
  const baseCapacity = calculateWeeklyCapacity(
    removeClassConflicts(input.availability, input.classSchedules),
    input.activityDensity,
    input.procrastination,
    policy,
  );
  const capacity = {
    ...baseCapacity,
    weeklyCapacityMinutes: Math.floor(
      baseCapacity.weeklyCapacityMinutes * (input.capacityMultiplier ?? 1),
    ),
  };
  const courses = input.snapshot.courseFactors.filter((factor) =>
    input.courses.some((course) => course.id === factor.courseId),
  );
  const baselineDuration = capacity.weeklyCapacityMinutes >= courses.length * 30 ? 30 : 15;
  const preserved = [...(input.preservedSessions ?? [])];

  const baselineCandidates = createCandidates(
    start,
    baselineDuration,
    input.availability,
    input.classSchedules,
    preserved,
    policy.minimumBreakMinutes,
    policy.horizonDays,
  );
  const extraCandidates =
    preferredDuration === baselineDuration
      ? baselineCandidates
      : createCandidates(
          start,
          preferredDuration,
          input.availability,
          input.classSchedules,
          preserved,
          policy.minimumBreakMinutes,
          policy.horizonDays,
        );

  const assigned: StudySession[] = [];
  const weeklyMinutes = new Map<number, number>();
  const dailyMinutes = new Map<string, number>();
  const courseWeeklyMinutes = new Map<string, number>();

  for (const session of preserved) {
    const week = weekOffset(start, session.date);
    if (week < 0 || week >= Math.ceil(policy.horizonDays / 7)) continue;
    weeklyMinutes.set(week, (weeklyMinutes.get(week) ?? 0) + session.duration);
    dailyMinutes.set(session.date, (dailyMinutes.get(session.date) ?? 0) + session.duration);
    const key = `${week}|${session.courseId}`;
    courseWeeklyMinutes.set(key, (courseWeeklyMinutes.get(key) ?? 0) + session.duration);
  }

  for (let week = 0; week < Math.ceil(policy.horizonDays / 7); week += 1) {
    const covered = new Set<string>();
    for (const candidate of baselineCandidates.filter(
      (item) => weekOffset(start, item.date) === week,
    )) {
      const currentWeek = weeklyMinutes.get(week) ?? 0;
      if (currentWeek + candidate.duration > capacity.weeklyCapacityMinutes) continue;
      if ((dailyMinutes.get(candidate.date) ?? 0) + candidate.duration > policy.dailyMaximumMinutes)
        continue;
      if (assigned.some((session) => sessionTooClose(candidate, session, policy.minimumBreakMinutes)))
        continue;

      const ranked = courses
        .filter(
          (factor) =>
            !covered.has(factor.courseId) &&
            (courseWeeklyMinutes.get(`${week}|${factor.courseId}`) ?? 0) < baselineDuration,
        )
        .sort((a, b) => {
          const aMinutes = courseWeeklyMinutes.get(`${week}|${a.courseId}`) ?? 0;
          const bMinutes = courseWeeklyMinutes.get(`${week}|${b.courseId}`) ?? 0;
          const rotationA =
            (courses.findIndex((item) => item.courseId === a.courseId) - week + courses.length) %
            Math.max(courses.length, 1);
          const rotationB =
            (courses.findIndex((item) => item.courseId === b.courseId) - week + courses.length) %
            Math.max(courses.length, 1);
          return aMinutes - bMinutes || rotationA - rotationB || a.courseId.localeCompare(b.courseId);
        });

      const factor = ranked[0];
      const course = factor && input.courses.find((item) => item.id === factor.courseId);
      if (!factor || !course) continue;

      appendSession(assigned, candidate, course, factor);
      covered.add(course.id);
      weeklyMinutes.set(week, currentWeek + candidate.duration);
      dailyMinutes.set(candidate.date, (dailyMinutes.get(candidate.date) ?? 0) + candidate.duration);
      courseWeeklyMinutes.set(
        `${week}|${course.id}`,
        (courseWeeklyMinutes.get(`${week}|${course.id}`) ?? 0) + candidate.duration,
      );
    }
  }

  const totalScore = courses.reduce((sum, course) => sum + course.score, 0) || 1;
  for (const candidate of extraCandidates) {
    const week = weekOffset(start, candidate.date);
    const currentWeek = weeklyMinutes.get(week) ?? 0;
    if (currentWeek + candidate.duration > capacity.weeklyCapacityMinutes) continue;
    if ((dailyMinutes.get(candidate.date) ?? 0) + candidate.duration > policy.dailyMaximumMinutes)
      continue;

    const occupied = [...preserved, ...assigned];
    if (occupied.some((session) => sessionTooClose(candidate, session, policy.minimumBreakMinutes)))
      continue;

    const ranked = courses
      .map((factor) => {
        const used = courseWeeklyMinutes.get(`${week}|${factor.courseId}`) ?? 0;
        const target = capacity.weeklyCapacityMinutes * (factor.score / totalScore);
        const weightedNeed = Math.max(0, target - used) / Math.max(preferredDuration, 1);
        return { factor, score: weightedNeed + candidateScore(candidate, factor, occupied, input) };
      })
      .sort((a, b) => b.score - a.score || a.factor.courseId.localeCompare(b.factor.courseId));

    const selected = ranked[0];
    const course = selected && input.courses.find((item) => item.id === selected.factor.courseId);
    if (!selected || !course) continue;

    appendSession(assigned, candidate, course, selected.factor);
    weeklyMinutes.set(week, currentWeek + candidate.duration);
    dailyMinutes.set(candidate.date, (dailyMinutes.get(candidate.date) ?? 0) + candidate.duration);
    courseWeeklyMinutes.set(
      `${week}|${course.id}`,
      (courseWeeklyMinutes.get(`${week}|${course.id}`) ?? 0) + candidate.duration,
    );
  }

  const sessions = [...preserved, ...assigned].sort((a, b) =>
    `${a.date}T${a.startTime}|${a.id}`.localeCompare(`${b.date}T${b.startTime}|${b.id}`),
  );

  return {
    id: `plan-${start}-${end}`,
    generatedAt:
      typeof input.today === "string" ? `${start}T00:00:00.000Z` : input.today.toISOString(),
    planningPeriod: { start, end },
    weeklyCapacityMinutes: capacity.weeklyCapacityMinutes,
    capacityPolicy: {
      capacityFactor: capacity.capacityFactor,
      densityFactor: capacity.densityFactor,
      dailyMaximumMinutes: policy.dailyMaximumMinutes,
      maximumSessionDuration: policy.maximumSessionDuration,
      minimumBreakMinutes: policy.minimumBreakMinutes,
    },
    prioritySnapshot: input.snapshot,
    sessions,
  };
}