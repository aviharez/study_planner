"use client";

import { ChevronRight } from "lucide-react";
import { addDays, dateInTimeZone, formatDateId, formatMinutesId, weekStart } from "@/lib/date";
import type { MainData } from "../data";
import { PageFrame } from "./PageFrame";
import { priorityLabel } from "./SessionCard";

export default function CoursesView({ data, onLogout }: { data: MainData; onLogout: () => void }) {
  const { setup } = data;
  const plan = setup.studyPlan;
  const today = dateInTimeZone(new Date(), setup.timezone);
  const startOfWeek = weekStart(today);
  const endOfWeek = addDays(startOfWeek, 6);

  const factors = new Map(
    plan.prioritySnapshot.courseFactors.map((factor) => [factor.courseId, factor]),
  );

  return (
    <PageFrame view="mata-kuliah" onLogout={onLogout}>
      <header>
        <p className="text-sm font-semibold text-coral">Mata kuliah</p>
        <p className="mt-5 text-base text-ink/60">
          Berikut adalah prioritas dari masing-masing mata kuliah dan ritme pada minggu ini.
        </p>
      </header>

      <div className="mt-10 space-y-3">
        {setup.courses.map((course) => {
          const factor = factors.get(course.id);
          const sessions = plan.sessions.filter(
            (session) =>
              session.courseId === course.id &&
              session.date >= startOfWeek &&
              session.date <= endOfWeek,
          );
          const event = setup.academicEvents
            .filter((item) => item.courseId === course.id && item.date >= today)
            .sort((a, b) => a.date.localeCompare(b.date))[0];
          const evaluation = setup.evaluations[course.id];

          return (
            <details
              key={course.id}
              className="accordion-panel group rounded-[1.5rem] border border-ink/10 bg-white/70 p-5"
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                <span>
                  <span className="block text-sm font-semibold text-moss">
                    Prioritas {priorityLabel(factor?.score ?? 0)}
                  </span>
                  <span className="mt-2 block text-xl font-bold tracking-[-0.03em]">
                    {course.name}
                  </span>
                </span>
                <ChevronRight
                  className="mt-1 shrink-0 transition group-open:rotate-90"
                  size={20}
                />
              </summary>

              <div className="mt-5 grid gap-3 border-t border-ink/10 pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold text-ink/50">Pemahaman</p>
                  <p className="mt-1 font-bold">{evaluation?.understanding ?? "—"} dari 5</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink/50">Kesulitan</p>
                  <p className="mt-1 font-bold">{evaluation?.difficulty ?? "—"} dari 5</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink/50">Minggu ini</p>
                  <p className="mt-1 font-bold">
                    {sessions.length} sesi ·{" "}
                    {formatMinutesId(sessions.reduce((sum, item) => sum + item.duration, 0))}
                  </p>
                </div>
              </div>

              {event && (
                <p className="mt-4 rounded-xl bg-sand p-3 text-sm">
                  <span className="font-semibold">Agenda terdekat:</span> {event.type} ·{" "}
                  {event.title} ·{" "}
                  {formatDateId(event.date, setup.timezone, { day: "numeric", month: "long" })}
                </p>
              )}
            </details>
          );
        })}
      </div>
    </PageFrame>
  );
}