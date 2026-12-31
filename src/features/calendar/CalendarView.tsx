"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { addDays } from "@/lib/date";
import { groupMonthEvents, type MonthEventGroup } from "./transform";
import type { PlanifyCalendarEvent } from "./types";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const CATEGORY_LABELS = {
  class: "Kuliah",
  study: "Belajar",
  assignment: "Tugas",
  quiz: "Kuis",
  exam: "Ujian",
  presentation: "Presentasi",
  project: "Proyek",
  other: "Agenda",
} as const;
const CATEGORY_COLORS = {
  class: "border-moss bg-sage text-moss",
  study: "border-coral bg-coral/10 text-coral",
  assignment: "border-amber-600 bg-amber-50 text-amber-800",
  quiz: "border-violet-500 bg-violet-50 text-violet-800",
  exam: "border-rose-600 bg-rose-50 text-rose-800",
  presentation: "border-sky-600 bg-sky-50 text-sky-800",
  project: "border-indigo-600 bg-indigo-50 text-indigo-800",
  other: "border-ink/30 bg-sand text-ink",
} as const;
const MONTH_CATEGORY_LABELS: Record<MonthEventGroup, string> = {
  class: "Kuliah",
  study: "Belajar",
  agenda: "Agenda",
  exam: "Ujian",
};
const MONTH_CATEGORY_COLORS: Record<MonthEventGroup, string> = {
  class: "bg-moss",
  study: "bg-coral",
  agenda: "bg-amber-600",
  exam: "bg-rose-600",
};

function formatDay(
  date: string,
  options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" },
) {
  return new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function EventButton({
  event,
  onSelect,
}: {
  event: PlanifyCalendarEvent;
  onSelect: (event: PlanifyCalendarEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(event)}
      className={`group w-full rounded-lg border-l-2 px-2 py-1.5 text-left text-xs transition hover:-translate-y-0.5 hover:shadow-sm ${CATEGORY_COLORS[event.category]}`}
    >
      <span className="block truncate font-semibold">{event.title}</span>
      {event.startTime && (
        <span className="mt-0.5 block opacity-70">
          {event.startTime}–{event.endTime}
        </span>
      )}
    </button>
  );
}

function Agenda({
  date,
  events,
  onSelect,
}: {
  date: string;
  events: PlanifyCalendarEvent[];
  onSelect: (event: PlanifyCalendarEvent) => void;
}) {
  const grouped = events
    .filter((event) => event.date === date)
    .sort((a, b) =>
      `${a.startTime ?? "99:99"}|${a.title}`.localeCompare(`${b.startTime ?? "99:99"}|${b.title}`),
    );
  return (
    <section aria-labelledby={`agenda-${date}`}>
      <h3
        id={`agenda-${date}`}
        className="text-xs font-bold uppercase tracking-[0.12em] text-ink/55"
      >
        {formatDay(date)}
      </h3>
      {grouped.length ? (
        <div className="mt-3 space-y-2">
          {grouped.map((event) => (
            <EventButton key={event.id} event={event} onSelect={onSelect} />
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-sand/70 p-4 text-sm text-ink/55">
          Tidak ada jadwal pada hari ini.
        </p>
      )}
    </section>
  );
}

function EventDetail({ event, onClose }: { event: PlanifyCalendarEvent; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-end bg-ink/30 p-3 sm:place-items-center"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        onClick={(eventClick) => eventClick.stopPropagation()}
        className="w-full max-w-md rounded-[1.5rem] bg-cream p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-coral">
              {CATEGORY_LABELS[event.category]} ·{" "}
              {event.source === "google" ? "Google Calendar" : "Study Planner"}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em]">{event.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full border border-ink/15"
            aria-label="Tutup detail kegiatan"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-5 text-sm font-semibold">
          {formatDay(event.date)}
          {event.startTime ? ` · ${event.startTime}–${event.endTime}` : ""}
        </p>
        {event.courseName && <p className="mt-2 text-sm text-ink/65">{event.courseName}</p>}
        {event.details && (
          <p className="mt-4 whitespace-pre-line rounded-xl bg-white/70 p-4 text-sm leading-6 text-ink/70">
            {event.details}
          </p>
        )}
      </section>
    </div>
  );
}

export default function CalendarView({
  events,
  initialDate,
  range,
}: {
  events: PlanifyCalendarEvent[];
  initialDate: string;
  range: { start: string; end: string };
}) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedEvent, setSelectedEvent] = useState<PlanifyCalendarEvent | null>(null);

  const monthDate = new Date(`${selectedDate}T12:00:00Z`);
  const monthStart = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1));
  const monthGridStart = addDays(
    monthStart.toISOString().slice(0, 10),
    monthStart.getUTCDay() === 0 ? -6 : 1 - monthStart.getUTCDay(),
  );
  const monthDates: string[] = Array.from({ length: 42 }, (_, index) =>
    addDays(monthGridStart, index),
  );
  const monthTitle = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(monthDate);

  const monthGroups = useMemo(() => groupMonthEvents(events), [events]);
  const selectedMonth = selectedDate.slice(0, 7);
  const firstMonth = range.start.slice(0, 7);
  const lastMonth = range.end.slice(0, 7);

  function move(offset: number) {
    const [year, month, day] = selectedDate.split("-").map(Number);
    const targetMonth = new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
    if (targetMonth < firstMonth || targetMonth > lastMonth) return;
    const lastDay = new Date(Date.UTC(year, month - 1 + offset + 1, 0)).getUTCDate();
    const candidate = `${targetMonth}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
    setSelectedDate(
      candidate < range.start ? range.start : candidate > range.end ? range.end : candidate,
    );
  }

  return (
    <div
      className="rounded-[1.75rem] border border-ink/10 bg-white/75 p-4 sm:p-6"
      aria-label="Kalender Study Planner"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-moss">Kalender Study Planner</p>
          <h2 className="mt-1 text-2xl font-bold capitalize tracking-[-0.04em]">{monthTitle}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={selectedMonth <= firstMonth}
            onClick={() => move(-1)}
            className="grid h-10 w-10 place-items-center rounded-full border border-ink/15 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Periode sebelumnya"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            disabled={selectedMonth >= lastMonth}
            onClick={() => move(1)}
            className="grid h-10 w-10 place-items-center rounded-full border border-ink/15 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Periode berikutnya"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(["class", "study", "assignment", "exam"] as const).map((category) => (
          <span key={category} className="inline-flex items-center gap-1.5 text-xs text-ink/60">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                category === "class"
                  ? "bg-moss"
                  : category === "study"
                    ? "bg-coral"
                    : category === "assignment"
                      ? "bg-amber-600"
                      : "bg-rose-600"
              }`}
            />
            {category === "assignment" ? "Agenda" : CATEGORY_LABELS[category]}
          </span>
        ))}
      </div>

      <div className="mt-6">
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink/65">
          {WEEKDAYS.map((day) => (
            <span key={day} className="py-2">
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {monthDates.map((date) => {
            const currentMonth = date.slice(0, 7) === selectedDate.slice(0, 7);
            const outsideRange = date < range.start || date > range.end;
            const indicators = monthGroups[date] ?? [];
            const visibleIndicators = indicators.slice(0, 3);
            const overflow = indicators
              .slice(3)
              .reduce((total, indicator) => total + indicator.count, 0);
            return (
              <button
                type="button"
                disabled={outsideRange}
                key={date}
                onClick={() => setSelectedDate(date)}
                className={`relative min-h-16 rounded-lg border p-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-30 ${
                  date === selectedDate
                    ? "border-coral bg-coral/10"
                    : "border-transparent hover:bg-sage/40"
                } ${currentMonth ? "text-ink" : "text-ink/25"}`}
              >
                <span className="font-semibold">{Number(date.slice(-2))}</span>
                {visibleIndicators.length > 0 && (
                  <span className="mt-1 flex min-h-3 items-center gap-1">
                    {visibleIndicators.map((indicator) => (
                      <span
                        key={indicator.category}
                        className="inline-flex items-center gap-0.5"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${MONTH_CATEGORY_COLORS[indicator.category]}`}
                        />
                        {indicator.count > 1 && (
                          <span className="text-[9px] font-semibold leading-none text-ink/60">
                            {indicator.count}
                          </span>
                        )}
                      </span>
                    ))}
                    {overflow > 0 && (
                      <span className="text-[10px] font-semibold leading-none text-ink/55">
                        +{overflow}
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          <Agenda date={selectedDate} events={events} onSelect={setSelectedEvent} />
        </div>
      </div>

      {selectedEvent && (
        <EventDetail event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}