"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { persistAdaptedPlan } from "@/app/actions/adaption";
import { savePreferences } from "@/app/actions/lifecycle";
import TimeRangeEditor from "@/components/TimeRangeEditor";
import {
  ACTIVITY_DENSITIES,
  FOCUS_DURATIONS,
  FOCUS_PERIODS,
  PROCRASTINATION_LEVELS,
  type ActivityDensity,
  type FocusPeriod,
  type Procrastination,
} from "@/domain/preferences";
import type { TimeRange } from "@/domain/schedule";
import type { MainData, MainSetup } from "@/features/main/data";
import { adaptStudyPlan } from "@/features/planning/adaption";
import { dateInTimeZone } from "@/lib/date";
import { uid } from "@/lib/utils";

function samePreferences(a: MainSetup, b: MainSetup) {
  const pick = (s: MainSetup) =>
    JSON.stringify({
      availability: s.availability,
      classSchedules: s.classSchedules,
      focusPeriods: s.focusPeriods,
      focusDuration: s.focusDuration,
      activityDensity: s.activityDensity,
      procrastination: s.procrastination,
    });
  return pick(a) === pick(b);
}

export default function PreferenceEditor({
  data,
  onUpdated,
}: {
  data: MainData;
  onUpdated: (nextSetup: MainSetup, nextPlanId?: string) => void;
}) {
  const [draft, setDraft] = useState<MainSetup>(data.setup);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [choice, setChoice] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<MainSetup | null>(null);
  const [replanning, setReplanning] = useState(false);

  const update = (patch: Partial<MainSetup>) =>
    setDraft((current) => ({ ...current, ...patch }));

  async function save() {
    const changed = !samePreferences(data.setup, draft);
    setSaving(true);
    const result = await savePreferences({
      availability: draft.availability,
      classSchedules: draft.classSchedules,
      focusPeriods: draft.focusPeriods,
      focusDuration: draft.focusDuration,
      activityDensity: draft.activityDensity,
      procrastination: draft.procrastination,
    });
    setSaving(false);
    setMessage(result.message);
    if (!result.ok) return;

    onUpdated(draft);
    if (changed) {
      setPendingDraft(draft);
      setChoice(true);
    }
  }

  async function chooseReplan(replan: boolean) {
    setChoice(false);
    if (!pendingDraft || !replan) {
      setMessage("Rencana saat ini dipertahankan.");
      return;
    }

    setReplanning(true);
    const result = adaptStudyPlan({
      data: pendingDraft,
      plan: data.setup.studyPlan,
      today: dateInTimeZone(new Date(), pendingDraft.timezone),
      evaluation: { perceivedLoad: 3, realism: "Ya" },
      replanFuture: true,
    });

    const persisted = await persistAdaptedPlan({
      sourcePlanId: data.remotePlanId,
      plan: result.plan,
    });

    setReplanning(false);
    if (!persisted.ok) {
      setMessage(persisted.message);
      return;
    }

    result.plan.remoteId = persisted.remotePlanId;
    const nextSetup: MainSetup = { ...pendingDraft, studyPlan: result.plan };
    setDraft(nextSetup);
    onUpdated(nextSetup, persisted.remotePlanId);
    setMessage(
      result.changes.length
        ? "Rencana disesuaikan untuk preferensi barumu."
        : "Preferensi tersimpan, rencana tetap aman.",
    );
  }

  const updateClass = (courseId: string, ranges: TimeRange[]) =>
    update({ classSchedules: { ...draft.classSchedules, [courseId]: ranges } });

  return (
    <section className="mt-10 rounded-[1.75rem] border border-ink/10 bg-white/80 p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-moss">Preferensi Belajar</p>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.05em]">
            Atur ritme yang cocok untukmu.
          </h2>
        </div>
        <span className="rounded-full bg-sage/60 px-3 py-1 text-xs font-semibold text-moss">
          Bisa diubah kapan saja
        </span>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Kiri: Waktu Belajar Tersedia */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">Waktu belajar tersedia</h3>
            <button
              type="button"
              onClick={() =>
                update({
                  availability: [
                    ...draft.availability,
                    { id: uid("availability"), day: "Senin", start: "19:00", end: "20:00" },
                  ],
                })
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-sage px-3 text-xs font-semibold text-moss"
            >
              <Plus size={14} /> Tambah waktu
            </button>
          </div>
          <TimeRangeEditor
            ranges={draft.availability}
            onChange={(ranges) => update({ availability: ranges })}
            emptyLabel="Belum ada waktu belajar. Tambahkan slot yang realistis."
          />
        </div>

        {/* Kanan: Jadwal Kuliah */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">Jadwal kuliah</h3>
            <span className="text-xs text-ink/50">Per semester</span>
          </div>
          <div className="space-y-3">
            {draft.courses.map((course) => (
              <details key={course.id} className="rounded-xl border border-ink/10 bg-cream p-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
                  {course.name}
                  <ChevronDown size={15} />
                </summary>
                <div className="mt-3 space-y-2">
                  <TimeRangeEditor
                    ranges={draft.classSchedules[course.id] ?? []}
                    onChange={(ranges) => updateClass(course.id, ranges)}
                    emptyLabel="Belum ada jadwal kuliah"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateClass(course.id, [
                        ...(draft.classSchedules[course.id] ?? []),
                        { id: uid("class"), day: "Senin", start: "09:00", end: "10:00" },
                      ])
                    }
                    className="text-xs font-semibold text-moss"
                  >
                    + Tambah jadwal
                  </button>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>

      {/* Kebiasaan Belajar */}
      <div className="mt-8 grid gap-4 border-t border-ink/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
        <fieldset className="text-sm font-semibold">
          <legend>Waktu fokus</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {FOCUS_PERIODS.map((period: FocusPeriod) => {
              const selected = draft.focusPeriods.includes(period);
              return (
                <button
                  key={period}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    if (selected && draft.focusPeriods.length === 1) {
                      setMessage("Pilih setidaknya satu waktu fokus.");
                      return;
                    }
                    update({
                      focusPeriods: selected
                        ? draft.focusPeriods.filter((item) => item !== period)
                        : [...draft.focusPeriods, period],
                    });
                  }}
                  className={`min-h-11 rounded-xl border px-3 text-sm font-normal ${
                    selected
                      ? "border-moss bg-moss text-cream"
                      : "border-ink/15 bg-cream hover:bg-sage/40"
                  }`}
                >
                  {period}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="text-sm font-semibold">
          Durasi sesi
          <select
            value={draft.focusDuration}
            onChange={(event) => update({ focusDuration: Number(event.target.value) })}
            className="mt-2 min-h-11 w-full rounded-xl border border-ink/15 bg-cream px-3 text-sm font-normal"
          >
            {FOCUS_DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} menit
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-semibold">
          Kepadatan
          <select
            value={draft.activityDensity}
            onChange={(event) => update({ activityDensity: event.target.value as ActivityDensity })}
            className="mt-2 min-h-11 w-full rounded-xl border border-ink/15 bg-cream px-3 text-sm font-normal"
          >
            {ACTIVITY_DENSITIES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>

        <label className="text-sm font-semibold">
          Kebiasaan menunda
          <select
            value={draft.procrastination}
            onChange={(event) => update({ procrastination: event.target.value as Procrastination })}
            className="mt-2 min-h-11 w-full rounded-xl border border-ink/15 bg-cream px-3 text-sm font-normal"
          >
            {PROCRASTINATION_LEVELS.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || replanning}
          className="min-h-12 rounded-xl bg-moss px-5 font-semibold text-cream hover:bg-dark_b disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Preferensi"}
        </button>
        {message && (
          <p role="status" className="text-sm text-ink/65">
            {message}
          </p>
        )}
      </div>

      {choice && (
        <div
          className="mt-5 rounded-2xl border border-coral/25 bg-coral/5 p-5"
          role="dialog"
          aria-labelledby="preference-choice"
        >
          <h3 id="preference-choice" className="font-bold">
            Preferensi belajarmu berubah
          </h3>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Perubahan ini dapat memengaruhi jadwal belajar yang belum dijalankan.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void chooseReplan(true)}
              className="min-h-11 rounded-xl bg-moss px-4 text-sm font-semibold text-cream"
            >
              Sesuaikan Rencana
            </button>
            <button
              type="button"
              onClick={() => void chooseReplan(false)}
              className="min-h-11 rounded-xl border border-ink/15 px-4 text-sm font-semibold"
            >
              Pertahankan Rencana Saat Ini
            </button>
          </div>
        </div>
      )}
    </section>
  );
}