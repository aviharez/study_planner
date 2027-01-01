"use client";

import { dateInTimeZone, formatDateId } from "@/lib/date";
import type { MainData } from "../data";
import { PageFrame } from "./PageFrame";
import { PlanPeriodEndedNotice, SessionCard } from "./SessionCard";

export default function TodayView({ data, onLogout }: { data: MainData; onLogout: () => void }) {
  const { setup } = data;
  const plan = setup.studyPlan;
  const today = dateInTimeZone(new Date(), setup.timezone);

  const todaySessions = plan.sessions
    .filter((session) => session.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const next = todaySessions.find(
    (session) => session.status === "planned" || session.status === "partial",
  );
  const later = todaySessions.filter((session) => session !== next && session.status === "planned");
  const agenda = [...setup.academicEvents]
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const agendaCourse = agenda
    ? setup.courses.find((course) => course.id === agenda.courseId)
    : undefined;

  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: setup.timezone,
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const greeting =
    hour < 12
      ? "Selamat pagi"
      : hour < 15
        ? "Selamat siang"
        : hour < 18
          ? "Selamat sore"
          : "Selamat malam";

  return (
    <PageFrame view="hari-ini" onLogout={onLogout}>
      <section>
        <p className="text-sm font-semibold text-coral">{greeting}</p>
        <h1 className="mt-3 max-w-6xl text-5xl font-bold leading-[0.95] tracking-[-0.07em] sm:text-5xl">
          Apa yang perlu kamu pelajari hari ini?
        </h1>
        <p className="mt-5 text-base text-ink/60">{formatDateId(today, setup.timezone)}</p>
      </section>

      <PlanPeriodEndedNotice data={data} />

      {next ? (
        <section className="mt-10 grid gap-5 lg:grid-cols-[.42fr_1fr]">
          <div className="rounded-[1.5rem] bg-coral p-5 text-white">
            <p className="text-sm text-white/75">Sesi berikutnya</p>
            <p className="mt-3 text-5xl font-bold tracking-[-0.06em]">{next.startTime}</p>
            <p className="mt-2 text-sm text-white/75">{next.duration} menit</p>
          </div>
          <SessionCard session={next} />
        </section>
      ) : (
        <section className="mt-10 rounded-[1.5rem] border border-ink/10 bg-white/70 p-6">
          <p className="text-lg font-bold">Hari ini lebih longgar.</p>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Belum ada sesi terjadwal untuk hari ini. Sesi berikutnya tetap bisa kamu lihat di
            kalender Jadwal Belajar.
          </p>
        </section>
      )}

      {later.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold tracking-[-0.04em]">Setelah ini</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {later.map((session) => (
              <SessionCard key={session.sessionKey} session={session} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[1.5rem] border border-ink/10 bg-sand p-5">
          <p className="text-sm font-semibold text-moss">Agenda terdekat</p>
          {agenda ? (
            <>
              <p className="mt-3 text-lg font-bold">
                {agenda.title ? `${agenda.type} · ${agenda.title}` : agenda.type}
              </p>
              {agendaCourse && (
                <p className="mt-1 text-sm font-semibold text-ink/80">{agendaCourse.name}</p>
              )}
              <p className="mt-2 text-sm text-ink/60">
                {formatDateId(agenda.date, setup.timezone, { day: "numeric", month: "long" })}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm leading-6 text-ink/65">
              Belum ada agenda akademik yang perlu diperhatikan.
            </p>
          )}
        </div>
        <div className="rounded-[1.5rem] border border-ink/10 bg-white/70 p-5">
          <p className="text-sm font-semibold text-moss">Ritme belajarmu</p>
          <p className="mt-3 text-lg font-bold">{setup.focusDuration} menit per sesi</p>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Waktu fokus: {setup.focusPeriods.join(", ")}.
          </p>
        </div>
      </section>
    </PageFrame>
  );
}