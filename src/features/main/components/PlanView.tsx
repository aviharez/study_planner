"use client";

import { useState } from "react";
import CalendarView from "@/features/calendar/CalendarView";
import { calendarRangeForPlan, combineCalendarEvents } from "@/features/calendar/transform";
import type { WeeklyEvaluation } from "@/features/planning/adaption";
import { dateInTimeZone } from "@/lib/date";
import type { MainData } from "../data";
import { PageFrame } from "./PageFrame";
import { PlanPeriodEndedNotice } from "./SessionCard";

function WeeklyEvaluationForm({
  data,
  onSubmit,
}: {
  data: MainData;
  onSubmit: (evaluation: WeeklyEvaluation) => Promise<{ ok: boolean; message: string }>;
}) {
  const [perceivedLoad, setPerceivedLoad] = useState<number | null>(null);
  const [realism, setRealism] = useState<WeeklyEvaluation["realism"]>("Sebagian Besar");
  const [courseId, setCourseId] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (perceivedLoad === null) {
      setMessage("Pilih dulu seberapa berat ritmemu minggu ini.");
      return;
    }
    setSaving(true);
    const result = await onSubmit({ perceivedLoad, realism, ...(courseId ? { courseId } : {}) });
    setMessage(result.message);
    setSaving(false);
  }

  return (
    <section className="mt-10 rounded-[1.5rem] border border-ink/10 bg-sand p-5 sm:p-6">
      <p className="text-m font-semibold text-coral">Evaluasi minggu ini</p>
      <p className="mt-2 text-sm leading-6 text-ink/60">
        Jawabanmu dapat membantu memindahkan beban tanpa membuat minggu depan terasa penuh.
      </p>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Seberapa berat ritmemu?</legend>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={perceivedLoad === value}
              onClick={() => setPerceivedLoad(value)}
              className={`min-h-11 rounded-xl border text-sm font-bold ${
                perceivedLoad === value
                  ? "border-moss bg-moss text-cream"
                  : "border-ink/15 bg-white hover:bg-moss/50"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink/50">
          <span>Lebih ringan</span>
          <span>Sangat berat</span>
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Apakah rencana ini terasa realistis?</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {(["Ya", "Sebagian Besar", "Tidak"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={realism === value}
              onClick={() => setRealism(value)}
              className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${
                realism === value
                  ? "border-moss bg-moss text-cream"
                  : "border-ink/15 bg-white hover:bg-moss/50"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-5 block text-sm font-semibold" htmlFor="weekly-course">
        Mata kuliah yang perlu lebih diperhatikan{" "}
        <span className="font-normal text-ink/50">(opsional)</span>
        <select
          id="weekly-course"
          value={courseId}
          onChange={(event) => setCourseId(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm font-normal"
        >
          <option value="">Belum memilih</option>
          {data.setup.courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={() => void submit()}
        disabled={saving}
        className="mt-5 min-h-12 rounded-xl bg-moss px-5 font-semibold text-cream hover:bg-dark_b disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Memperbarui rencana..." : "Perbarui Rencana"}
      </button>

      {message && (
        <p className="mt-3 text-sm text-ink/65" role="status">
          {message}
        </p>
      )}
    </section>
  );
}

export default function PlanView({
  data,
  onLogout,
  onAdapt,
}: {
  data: MainData;
  onLogout: () => void;
  onAdapt: (evaluation: WeeklyEvaluation) => Promise<{ ok: boolean; message: string }>;
}) {
  const { setup } = data;
  const plan = setup.studyPlan;
  const today = dateInTimeZone(new Date(), setup.timezone);
  const range = calendarRangeForPlan(today, plan.planningPeriod);

  const events = combineCalendarEvents(
    {
      courses: setup.courses,
      classSchedules: setup.classSchedules,
      sessions: plan.sessions,
      academicEvents: setup.academicEvents,
    },
    range,
  );

  return (
    <PageFrame view="jadwal-belajar" onLogout={onLogout}>
      <header>
        <p className="text-sm font-semibold text-coral">Rencana belajar</p>
        <h1 className="mt-3 max-w-6xl text-3xl font-bold leading-[0.95] tracking-[-0.07em]">
          Kalender rencana belajar selama 4 minggu ke depan.
        </h1>
        <p className="mt-5 text-base text-ink/60">
          Rencana ke depan dapat diubah sesuai dengan kondisimu terkini
        </p>
      </header>

      <PlanPeriodEndedNotice data={data} />

      <div className="mt-10">
        <CalendarView events={events} initialDate={range.start} range={range} />
      </div>

      {plan.changeSummary && plan.changeSummary.length > 0 && (
        <aside
          className="mt-10 rounded-[1.5rem] border border-coral/30 bg-coral/10 p-5"
          role="status"
        >
          <p className="text-sm font-semibold text-coral">Rencanamu Diperbarui</p>
          <p className="mt-2 text-sm leading-6 text-ink/70">{plan.adaptationReason}</p>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-ink/75">
            {plan.changeSummary.map((change) => (
              <li
                key={change.sessionKey}
                className="border-t border-coral/15 pt-2 first:border-0 first:pt-0"
              >
                <span className="font-semibold">{change.courseName}</span> · {change.reason}
              </li>
            ))}
          </ul>
        </aside>
      )}

      <WeeklyEvaluationForm data={data} onSubmit={onAdapt} />
    </PageFrame>
  );
}