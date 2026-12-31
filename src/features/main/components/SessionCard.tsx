"use client";

import type { StudySession, StudySessionStatus } from "@/domain/planning";
import { dateInTimeZone } from "@/lib/date";
import type { MainData } from "../data";

export function priorityLabel(score: number) {
  return score >= 0.66 ? "Tinggi" : score >= 0.4 ? "Sedang" : "Terjaga";
}

export function statusLabel(status: StudySessionStatus) {
  return status === "completed"
    ? "Selesai"
    : status === "partial"
      ? "Selesai sebagian"
      : status === "missed"
        ? "Tidak sempat"
        : "Terjadwal";
}

export function SessionCard({ session }: { session: StudySession }) {
  return (
    <article className="group rounded-[1.5rem] border border-ink/10 bg-white/80 p-5 transition hover:-translate-y-0.5 hover:border-moss/30 hover:shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-coral">
            {session.startTime} · {session.duration} menit
          </p>
          <h3 className="mt-2 truncate text-xl font-bold tracking-[-0.03em]">
            {session.courseName}
          </h3>
        </div>
        <span className="rounded-full bg-sage/60 px-3 py-1 text-xs font-semibold text-moss">
          {statusLabel(session.status)}
        </span>
      </div>
      {session.studyMethod && (
        <p className="mt-4 text-sm font-semibold text-moss">{session.studyMethod}</p>
      )}
      {session.studyGoal && (
        <p className="mt-1 text-sm leading-6 text-ink/65">{session.studyGoal}</p>
      )}
    </article>
  );
}

export function PlanPeriodEndedNotice({ data }: { data: MainData }) {
  const { setup } = data;
  const today = dateInTimeZone(new Date(), setup.timezone);
  if (today <= setup.studyPlan.planningPeriod.end) return null;

  return (
    <section
      className="mt-3 rounded-[1.5rem] border border-amber-600/30 bg-amber-50 p-5"
      role="status"
    >
      <p className="text-sm font-semibold text-amber-800">Periode jadwal belajar telah berakhir</p>
      <p className="mt-2 text-sm leading-6 text-amber-900/75">
        Sesi belajar 4 minggu telah selesai. Buat jadwal belajar baru di bagian{" "}
        <a
          href="/profil"
          className="font-semibold text-amber-900 underline decoration-amber-600/40 underline-offset-2"
        >
          Profil
        </a>{" "}
        untuk memulai periode berikutnya.
      </p>
    </section>
  );
}