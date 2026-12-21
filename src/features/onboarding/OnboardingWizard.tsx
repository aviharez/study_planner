"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Course, KrsExtractionMetadata } from "@/domain/course";
import { updateSemesterSetupPayload } from "@/features/semester/bootstrap";
import CoursesStep from "./components/CoursesStep";
import KrsStep from "./components/KrsStep";
import OnboardingShell from "./components/OnboardingShell";

type KrsMeta = {
  krsFileName: string;
  krsFileType: string;
  krsFileSize: number;
  semester?: string;
  krsExtraction: KrsExtractionMetadata;
  krsStoragePath?: string;
  krsDocumentId?: string;
};

type OnboardingWizardProps = {
  supabase: SupabaseClient | null;
  userId: string;
  semesterId: string;
  onLogout: () => void;
};

export default function OnboardingWizard({
  supabase,
  userId,
  semesterId,
  onLogout,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [courses, setCourses] = useState<Course[]>([]);
  const [krsMeta, setKrsMeta] = useState<KrsMeta | null>(null);

  const canMove =
    step === 0
      ? courses.length > 0 && krsMeta?.krsExtraction.status === "completed"
      : step === 1
        ? courses.length > 0 && courses.every((c) => c.name.trim() && c.credits > 0)
        : false;

  async function handleNext() {
    if (step === 0) {
      setStep(1);
      return;
    }

    if (step === 1 && supabase && semesterId) {
      await updateSemesterSetupPayload(supabase, semesterId, userId, {
        step: 2,
        courses,
        ...krsMeta,
      });
      setStep(2);
    }
  }

  return (
    <OnboardingShell
      step={step}
      canMove={canMove}
      onBack={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => void handleNext()}
      onLogout={onLogout}
    >
      {step === 0 && (
        <KrsStep
          supabase={supabase}
          semesterId={semesterId}
          onCompleted={(payload) => {
            setCourses(payload.courses);
            setKrsMeta({
              krsFileName: payload.file.name,
              krsFileType: payload.file.type,
              krsFileSize: payload.file.size,
              semester: payload.semester,
              krsExtraction: payload.krsExtraction,
              krsStoragePath: payload.krsStoragePath,
              krsDocumentId: payload.krsDocumentId,
            });
          }}
        />
      )}

      {step === 1 && (
        <CoursesStep
          courses={courses}
          krsExtraction={krsMeta?.krsExtraction}
          onChangeCourses={setCourses}
        />
      )}

      {step === 2 && (
        <p className="text-sm text-moss">
          {courses.length} mata kuliah sudah divalidasi dan tersimpan ke semester aktif!
        </p>
      )}
    </OnboardingShell>
  );
}