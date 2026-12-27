import { defaultStudyPreferences, type StudyPreferences } from "@/domain/preferences";

const SEMESTER_NAME = /^(Ganjil|Genap)\s+(\d{4})\/(\d{4})$/;

function nextFromName(name: string) {
  const match = SEMESTER_NAME.exec(name);
  if (!match) return null;
  const start = Number(match[2]);
  const end = Number(match[3]);
  return match[1] === "Ganjil" ? `Genap ${start}/${end}` : `Ganjil ${start + 1}/${end + 1}`;
}

export function nextSemesterName(
  previousName: string | undefined,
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

export function createNewSemesterPayload(
  previous: Partial<StudyPreferences> & { timezone?: string },
  reusePreferences: boolean,
  name: string,
) {
  return {
    step: 0,
    timezone: previous.timezone || "UTC",
    semester: name,
    courses: [],
    classSchedules: {},
    availability: [],
    focusPeriods: reusePreferences && previous.focusPeriods?.length
      ? [...previous.focusPeriods]
      : [...defaultStudyPreferences.focusPeriods],
    focusDuration: reusePreferences && previous.focusDuration
      ? previous.focusDuration
      : defaultStudyPreferences.focusDuration,
    activityDensity: reusePreferences && previous.activityDensity
      ? previous.activityDensity
      : defaultStudyPreferences.activityDensity,
    procrastination: reusePreferences && previous.procrastination
      ? previous.procrastination
      : defaultStudyPreferences.procrastination,
    evaluations: {},
    academicEvents: [],
    planActive: false,
  };
}