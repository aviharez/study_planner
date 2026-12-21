"use client";

import { ONBOARDING_STEPS } from "../constants";

export default function StepHeader({ step }: { step: number }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-5">
      <div>
        <p className="text-sm font-semibold text-moss">Langkah {step + 1} dari 6</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-ink sm:text-4xl">
          {ONBOARDING_STEPS[step]}
        </h1>
      </div>
      <div className="hidden text-right sm:block">
        <p className="text-xs uppercase tracking-[0.16em] text-ink/45">Langkah persiapan</p>
        <div className="mt-3 h-1.5 w-36 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all duration-500"
            style={{ width: `${((step + 1) / 6) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}