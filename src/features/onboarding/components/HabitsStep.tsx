"use client";

import { Check } from "lucide-react";
import {
  ACTIVITY_DENSITIES,
  FOCUS_DURATIONS,
  FOCUS_PERIODS,
  PROCRASTINATION_LEVELS,
  type StudyPreferences,
} from "@/domain/preferences";

type HabitsStepProps = {
  value: StudyPreferences;
  onChange: (patch: Partial<StudyPreferences>) => void;
};

export default function HabitsStep({ value, onChange }: HabitsStepProps) {
  return (
    <div className="max-w-4xl">
      <p className="max-w-xl text-base leading-7 text-ink/65">
        Isi sesuai dengan kebiasaan dan kondisimu.
      </p>

      <div className="mt-3 grid gap-5 md:grid-cols-2">
        {/* 1. Waktu Fokus */}
        <section className="rounded-[1.5rem] border border-ink/15 bg-white/70 p-5 sm:p-6">
          <h2 className="text-lg font-bold">Kapan kamu paling fokus?</h2>
          <p className="mt-2 text-sm text-ink/60">Boleh pilih lebih dari satu.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {FOCUS_PERIODS.map((period) => {
              const selected = value.focusPeriods.includes(period);
              return (
                <button
                  type="button"
                  key={period}
                  onClick={() =>
                    onChange({
                      focusPeriods: selected
                        ? value.focusPeriods.filter((item) => item !== period)
                        : [...value.focusPeriods, period],
                    })
                  }
                  className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition ${
                    selected
                      ? "border-moss bg-moss text-cream"
                      : "border-ink/15 bg-cream hover:border-moss"
                  }`}
                >
                  {period}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Durasi Fokus */}
        <section className="rounded-[1.5rem] border border-ink/15 bg-white/70 p-5 sm:p-6">
          <h2 className="text-lg font-bold">Berapa lama kamu bisa fokus?</h2>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {FOCUS_DURATIONS.map((duration) => (
              <button
                type="button"
                key={duration}
                onClick={() => onChange({ focusDuration: duration })}
                className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition ${
                  value.focusDuration === duration
                    ? "border-moss bg-moss text-cream"
                    : "border-ink/15 bg-cream hover:border-moss"
                }`}
              >
                {duration} menit
              </button>
            ))}
          </div>
        </section>

        {/* 3. Kepadatan Aktivitas */}
        <section className="rounded-[1.5rem] border border-ink/15 bg-white/70 p-5 sm:p-6 md:col-span-2">
          <h2 className="text-lg font-bold">Seberapa padat aktivitasmu bulan ini?</h2>
          <div className="mt-5 grid gap-2 sm:grid-cols-5">
            {ACTIVITY_DENSITIES.map((density) => (
              <button
                type="button"
                key={density}
                onClick={() => onChange({ activityDensity: density })}
                className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition ${
                  value.activityDensity === density
                    ? "border-moss bg-moss text-cream"
                    : "border-ink/15 bg-cream hover:border-moss"
                }`}
              >
                {density}
              </button>
            ))}
          </div>
          <div className="mt-6 h-2 rounded-full bg-gradient-to-r from-sage via-sand to-coral" />
          <div className="mt-2 flex justify-between text-xs text-ink/50">
            <span>Lebih longgar</span>
            <span>Lebih padat</span>
          </div>
        </section>

        {/* 4. Kebiasaan Menunda */}
        <section className="rounded-[1.5rem] border border-ink/15 bg-white/70 p-5 sm:p-6 md:col-span-2">
          <h2 className="text-lg font-bold">Seberapa sering kamu menunda waktu belajar?</h2>
          <div className="mt-5 grid gap-2 sm:grid-cols-4">
            {PROCRASTINATION_LEVELS.map((answer) => (
              <button
                type="button"
                key={answer}
                onClick={() => onChange({ procrastination: answer })}
                className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition ${
                  value.procrastination === answer
                    ? "border-moss bg-moss text-cream"
                    : "border-ink/15 bg-cream hover:border-moss"
                }`}
              >
                {answer}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}