import assert from "node:assert/strict";
import test from "node:test";
import type { AcademicEvent } from "@/domain/evaluation";
import { describePlanChange } from "./adaption";
import { buildPlanningSnapshot, DEFAULT_PRIORITY_POLICY } from "./priority";
import { buildValidStudySlots, generateStudyPlan, removeClassConflicts } from "./scheduling";

const TODAY = "2027-01-02";
const range = (day: string, start: string, end: string) => ({
  id: `${day}-${start}`,
  day,
  start,
  end,
});
const courses = [
  { id: "pra", name: "Pra Skripsi", credits: 3 },
  { id: "mobile", name: "Pemrograman Mobile II", credits: 3 },
  { id: "bahasa", name: "Bahasa Indonesia", credits: 2 },
];
const availability = ["Senin", "Selasa", "Rabu", "Kamis"].map((day) =>
  range(day, "19:00", "21:00"),
);
const classSchedules = { pra: [range("Senin", "19:00", "21:00")] };

const slotsFor = (focusDuration: number) =>
  buildValidStudySlots({
    availability,
    classSchedules,
    focusDuration,
    activityDensity: "Seimbang",
    today: TODAY,
  });

test("bobot SAW tetap sama dengan hasil kuesioner di proposal", () => {
  assert.equal(DEFAULT_PRIORITY_POLICY.knowledgeGap, 0.2615);
  assert.equal(DEFAULT_PRIORITY_POLICY.urgency, 0.2585);
  assert.equal(DEFAULT_PRIORITY_POLICY.academicLoad, 0.2217);
  assert.equal(DEFAULT_PRIORITY_POLICY.difficulty, 0.2583);
});

test("jam kuliah dikeluarkan dari waktu belajar", () => {
  const usable = removeClassConflicts(
    [range("Senin", "18:00", "22:00"), range("Selasa", "19:00", "21:00")],
    { a: [range("Senin", "19:00", "20:00")] },
  );
  assert.deepEqual(
    usable.map(({ day, start, end }) => `${day} ${start}-${end}`),
    ["Senin 18:00-19:00", "Senin 20:00-22:00", "Selasa 19:00-21:00"],
  );
});

for (const focusDuration of [25, 45, 60, 90]) {
  test(`durasi fokus ${focusDuration} menit: jatah sesi tidak melebihi slot dan turun saat beban berat`, () => {
    const { slots, capacity } = slotsFor(focusDuration);
    assert.ok(slots.length > 0);
    assert.ok(!slots.some((slot) => slot.day === "Senin"));
    const perWeek = slots.filter((slot) => slot.week === 1).length;
    const normal = Math.floor(capacity.weeklyCapacityMinutes / focusDuration);
    const heavy = Math.floor((capacity.weeklyCapacityMinutes * 0.8) / focusDuration);
    assert.ok(normal <= perWeek);
    assert.ok(heavy < normal);
  });
}

test("sistem cadangan ikut mengurangi jadwal saat evaluasi berat", () => {
  const evaluations = Object.fromEntries(
    courses.map((course) => [course.id, { understanding: 3, difficulty: 3 }]),
  );
  const academicEvents: AcademicEvent[] = [];
  const snapshot = buildPlanningSnapshot(
    { courses, evaluations, academicEvents, availability },
    { today: TODAY },
  );
  const plan = (capacityMultiplier?: number) =>
    generateStudyPlan({
      courses,
      availability,
      classSchedules,
      focusPeriods: ["Malam"],
      focusDuration: 45,
      activityDensity: "Seimbang",
      academicEvents,
      snapshot,
      today: TODAY,
      capacityMultiplier,
    });
  const total = (value: ReturnType<typeof plan>) =>
    value.sessions.reduce((sum, session) => sum + session.duration, 0);
  assert.ok(total(plan(0.8)) < total(plan()));

  const message = describePlanChange(plan().sessions, plan(0.8).sessions, courses, TODAY);
  assert.match(message, /berubah dari \d+ menjadi \d+/);
});
