"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { startNewSemester as createSemester } from "@/app/actions/lifecycle";
import type { Course } from "@/domain/course";
import type { MainData, MainSetup } from "@/features/main/data";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import NewSemesterModal from "./components/NewSemesterModal";
import PreferenceEditor from "./components/PreferenceEditor";
import NotificationSettingsCard from "./components/NotificationSettingsCard";

type SemesterHistoryItem = {
  id: string;
  name: string;
  is_active: boolean;
  setup_payload: unknown;
};

export default function ProfileView({
  data,
  onLogout,
  onSetupUpdated,
}: {
  data: MainData;
  onLogout: () => void;
  onSetupUpdated: (nextSetup: MainSetup, nextPlanId?: string) => void;
}) {
  const [semesterMessage, setSemesterMessage] = useState("");
  const [email, setEmail] = useState("");
  const [history, setHistory] = useState<SemesterHistoryItem[]>([]);
  const [confirmNew, setConfirmNew] = useState(false);
  const [reuse, setReuse] = useState(true);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data: authData }) => {
      if (!authData.user) return;
      setEmail(authData.user.email ?? "");
      void supabase
        .from("semesters")
        .select("id, name, is_active, setup_payload")
        .eq("user_id", authData.user.id)
        .order("updated_at", { ascending: false })
        .then(({ data: semesters }) => setHistory((semesters ?? []) as SemesterHistoryItem[]));
    });
  }, [supabase]);

  async function beginSemester() {
    setConfirmNew(false);
    const result = await createSemester(reuse);
    if (result.ok) window.location.replace("/");
    else setSemesterMessage(result.message);
  }

  const active = history.find((item) => item.is_active);
  const inactiveHistory = history.filter((item) => item.id !== active?.id && !item.is_active);

  return (
    <div className="mx-auto max-w-5xl">
      <section className="text-center">
        <p className="text-sm font-semibold text-coral">Profil</p>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-ink/65">
          Kelola akun, semester aktif, preferensi, dan pengingat belajar.
        </p>
      </section>

      <section className="mt-10 rounded-[1.75rem] border border-ink/10 bg-white/80 p-6 sm:p-8">
        <p className="text-sm font-semibold text-moss">Akun</p>
        <p className="mt-3 text-sm text-ink/60">
          {email || "Akun tersambung dan data semester tersimpan aman."}
        </p>
      </section>

      <section className="mt-6 rounded-[1.75rem] border border-ink/10 bg-white/80 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-moss">Semester Aktif</p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.05em]">{data.setup.semester}</h2>
            <p className="mt-2 text-sm text-ink/60">
              {data.setup.courses.length} mata kuliah ·{" "}
              {data.setup.courses.reduce((sum, course) => sum + course.credits, 0)} SKS
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmNew(true)}
            className="min-h-11 rounded-xl bg-moss px-4 text-sm font-semibold text-cream hover:bg-dark_b"
          >
            Mulai Semester Baru
          </button>
        </div>

        {semesterMessage && (
          <p className="mt-4 text-sm font-semibold text-ink/70" role="status">
            {semesterMessage}
          </p>
        )}

        {inactiveHistory.length > 0 && (
          <details className="mt-6 rounded-2xl border border-ink/10 bg-cream p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold">Riwayat Semester</h3>
                <p className="mt-0.5 text-xs text-ink/55">
                  {inactiveHistory.length} semester sebelumnya · klik untuk melihat
                </p>
              </div>
              <ChevronDown size={16} className="shrink-0 text-ink/60" />
            </summary>

            <div className="mt-4 space-y-2 border-t border-ink/10 pt-4">
              {inactiveHistory.map((item) => {
                const payload = (item.setup_payload ?? {}) as { courses?: Course[] };
                const credits =
                  payload.courses?.reduce((sum, course) => sum + (course.credits ?? 0), 0) ?? 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-white p-3 text-sm"
                  >
                    <span>
                      <span className="block font-semibold">{item.name}</span>
                      <span className="text-ink/55">
                        {payload.courses?.length ?? 0} mata kuliah · {credits} SKS · Riwayat
                      </span>
                    </span>
                    <span className="text-xs text-ink/50">Hanya baca</span>
                  </div>
                );
              })}
            </div>
          </details>
        )}
      </section>

      <PreferenceEditor data={data} onUpdated={onSetupUpdated} />

      <NotificationSettingsCard />

      <NewSemesterModal
        open={confirmNew}
        reuse={reuse}
        onReuseChange={setReuse}
        onConfirm={() => void beginSemester()}
        onCancel={() => setConfirmNew(false)}
      />
    </div>
  );
}