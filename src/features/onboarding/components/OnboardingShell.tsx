"use client";

import { useEffect } from "react";
import { ArrowLeft, ArrowRight, Check, LogOut } from "lucide-react";
import { ONBOARDING_STEPS } from "../constants";
import StepHeader from "./StepHeader";
import MotionLayer from "@/components/MotionLayer";

type OnboardingShellProps = {
  step: number;
  canMove?: boolean;
  hint?: string | null;
  onBack?: () => void;
  onNext?: () => void;
  onLogout: () => void;
  children: React.ReactNode;
};

export default function OnboardingShell({
  step,
  canMove = false,
  hint,
  onBack,
  onNext,
  onLogout,
  children,
}: OnboardingShellProps) {
  // Setiap pindah langkah, mulai lagi dari atas halaman
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  return (
    <main className="grain relative min-h-screen w-full max-w-full overflow-x-hidden px-4 py-5 sm:px-8 sm:py-7">
      <MotionLayer/>
      <div className="relative mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-5">
          <a href="/" className="flex items-center gap-2 text-lg font-bold tracking-[-0.04em]">
            <span className="grid h-9 w-9 place-items-center rounded-xl text-cream">
              <img src="/Logo-study-planner.png" alt="Study Planner" className="h-15 w-20 object-contain" />
            </span>
            Study Planner
          </a>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-9 items-center gap-1 rounded-xl border border-ink/15 bg-white/60 px-3 text-xs font-semibold hover:bg-sage"
            >
              <LogOut size={14} />
              Keluar
            </button>
          </div>
        </header>
    
        {/* Barisan 6 Stepper */}
        <div className="mt-10 flex gap-2 overflow-x-auto pb-1" aria-label="Langkah pengisian">
          {ONBOARDING_STEPS.map((label, index) => (
            <div
              key={label}
              aria-current={index === step ? "step" : undefined}
              className={`flex shrink-0 items-center gap-2 text-xs font-semibold ${
                index === step ? "text-ink" : index < step ? "text-moss" : "text-ink/35"
              }`}
            >
              <span
                className={`grid h-7 w-7 place-items-center rounded-full ${
                  index < step
                    ? "bg-moss text-cream"
                    : index === step
                      ? "bg-moss text-white"
                      : "border border-ink/20"
                }`}
              >
                {index < step ? <Check size={14} /> : index + 1}
              </span>
              <span className="hidden sm:inline">{label}</span>
              {index < 5 && <span className="mx-1 h-px w-5 bg-ink/10" />}
            </div>
          ))}
        </div>

        {step < ONBOARDING_STEPS.length - 1 && (
          <p className="mt-3 text-xs text-ink/55 sm:hidden">
            Berikutnya: {ONBOARDING_STEPS[step + 1]}
          </p>
        )}

        {/* Kartu Utama */}
        <section className="mt-10 rounded-[2rem] border border-ink/10 bg-cream/75 p-5 shadow-[0_20px_70px_rgba(23,37,31,.06)] sm:p-8 md:p-10">
          <StepHeader step={step} />

          {children}

          {/* Tombol Kembali & Lanjutkan */}
          {step !== 5 && (
            <div
              className={`mt-8 flex flex-col-reverse items-stretch gap-3 border-t border-ink/10 pt-5 sm:flex-row sm:items-center ${
                step === 0 ? "justify-end" : "justify-between"
              }`}
            >
              {step !== 0 && (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-ink/15 px-5 font-semibold text-ink transition hover:bg-sage/40"
                >
                  <ArrowLeft size={17} />
                  Kembali
                </button>
              )}

              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
                {!canMove && hint && (
                  <p id="next-hint" role="status" className="max-w-md text-sm text-coral">
                    {hint}
                  </p>
                )}
                <button
                  type="button"
                  onClick={onNext}
                  disabled={!canMove}
                  aria-describedby={!canMove && hint ? "next-hint" : undefined}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-moss px-5 font-semibold text-cream transition hover:bg-dark_b disabled:cursor-not-allowed disabled:opacity-35 sm:flex-none"
                >
                  Lanjutkan
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}