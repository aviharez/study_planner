"use client";

import { ChevronDown, Plus } from "lucide-react";
import type { Course } from "@/domain/course";
import { ACADEMIC_EVENT_TYPES, type AcademicEvent } from "@/domain/evaluation";
import { dateInTimeZone } from "@/lib/date";
import { uid } from "@/lib/utils";

type AgendaEditorProps = {
  courses: Course[];
  events: AcademicEvent[];
  timezone: string;
  onChange: (next: AcademicEvent[]) => void;
};

export default function AgendaEditor({
  courses,
  events,
  timezone,
  onChange,
}: AgendaEditorProps) {
  const updateEvent = (id: string, patch: Partial<AcademicEvent>) =>
    onChange(events.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  return (
    <div className="mt-8 border-t border-ink/10 pt-6">
      <details className="rounded-2xl border border-ink/10 bg-cream p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold">Agenda Akademik</h3>
            <p className="mt-0.5 text-xs text-ink/55">
              {events.length > 0
                ? `${events.length} agenda tersimpan · klik untuk kelola atau tambah`
                : "Belum ada agenda · klik untuk menambahkan tugas, kuis, atau ujian"}
            </p>
          </div>
          <ChevronDown size={16} className="shrink-0 text-ink/60" />
        </summary>

        <div className="mt-4 space-y-3 border-t border-ink/10 pt-4">
          <div className="flex justify-end">
            <button
              type="button"
              disabled={courses.length === 0}
              onClick={() =>
                onChange([
                  ...events,
                  {
                    id: uid("event"),
                    courseId: courses[0]?.id ?? "",
                    type: "Tugas",
                    title: "",
                    date: dateInTimeZone(new Date(), timezone),
                    importance: 3,
                    notes: "",
                  },
                ])
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-sage px-3 text-xs font-semibold text-moss"
            >
              <Plus size={14} /> Tambah agenda
            </button>
          </div>

          {events.map((event) => (
            <div
              key={event.id}
              className="grid gap-2 rounded-xl border border-ink/10 bg-white p-3 sm:grid-cols-[1.2fr_.9fr_1.2fr_.9fr_.7fr_auto] sm:items-end"
            >
              <label className="text-xs font-semibold text-ink/60">
                Mata Kuliah
                <select
                  value={event.courseId}
                  onChange={(e) => updateEvent(event.id, { courseId: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-cream px-2 text-sm font-normal"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-ink/60">
                Jenis
                <select
                  value={event.type}
                  onChange={(e) =>
                    updateEvent(event.id, { type: e.target.value as AcademicEvent["type"] })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-cream px-2 text-sm font-normal"
                >
                  {ACADEMIC_EVENT_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-ink/60">
                Judul
                <input
                  value={event.title}
                  placeholder="Contoh: UTS Bab 1-4"
                  onChange={(e) => updateEvent(event.id, { title: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-cream px-2 text-sm font-normal"
                />
              </label>

              <label className="text-xs font-semibold text-ink/60">
                Tanggal
                <input
                  type="date"
                  min={dateInTimeZone(new Date(), timezone)}
                  value={event.date}
                  onChange={(e) => updateEvent(event.id, { date: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-cream px-2 text-sm font-normal"
                />
              </label>

              <label className="text-xs font-semibold text-ink/60">
                Urgensi
                <select
                  value={event.importance}
                  onChange={(e) =>
                    updateEvent(event.id, {
                      importance: Number(e.target.value) as AcademicEvent["importance"],
                    })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-cream px-2 text-sm font-normal"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}/5
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                aria-label="Hapus agenda"
                onClick={() => onChange(events.filter((item) => item.id !== event.id))}
                className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-coral"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}