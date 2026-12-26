export const FOCUS_PERIODS = ["Pagi", "Siang", "Sore", "Malam"] as const;
export const FOCUS_DURATIONS = [25, 45, 60, 90] as const;
export const ACTIVITY_DENSITIES = [
  "Sangat Longgar",
  "Cukup Longgar",
  "Seimbang",
  "Padat",
  "Sangat Padat",
] as const;
export const PROCRASTINATION_LEVELS = [
  "Jarang",
  "Kadang-kadang",
  "Sering",
  "Sangat Sering",
] as const;

export type FocusPeriod = (typeof FOCUS_PERIODS)[number];
export type ActivityDensity = (typeof ACTIVITY_DENSITIES)[number];
export type Procrastination = (typeof PROCRASTINATION_LEVELS)[number];

export type StudyPreferences = {
  focusPeriods: FocusPeriod[];
  focusDuration: number;
  activityDensity: ActivityDensity;
  procrastination: Procrastination;
};

export const defaultStudyPreferences: StudyPreferences = {
  focusPeriods: ["Malam"],
  focusDuration: 45,
  activityDensity: "Seimbang",
  procrastination: "Kadang-kadang",
};