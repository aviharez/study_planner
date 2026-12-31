"use client";

import { useEffect, useMemo, useState } from "react";
import AuthLanding from "@/features/auth/AuthLanding";
import { loadMainData } from "@/features/main/data";
import {
  ensureActiveSemester,
  upsertProfileTimezone,
} from "@/features/semester/bootstrap";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import OnboardingWizard from "../onboarding/OnboardingWizard";

type ActiveSessionState = {
  userId: string;
  email: string;
  semesterId: string;
  semesterName: string;
  hasActivePlan: boolean;
};

// Fungsi murni async: hanya ambil data, TIDAK menyentuh setState
async function fetchSessionState(
  supabase: ReturnType<typeof createSupabaseBrowserClient>,
): Promise<ActiveSessionState | null> {
  if (!supabase) return null;

  const isRecovery =
    window.location.hash.includes("type=recovery") ||
    new URLSearchParams(window.location.search).get("recovery") === "1";
  if (isRecovery) return null;

  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  // 1. Cek apakah user sudah punya rencana aktif yang sudah dikonfirmasi
  const activeMain = await loadMainData(supabase);
  if (activeMain) {
    return {
      userId: data.user.id,
      email: data.user.email ?? "-",
      semesterId: activeMain.semesterId,
      semesterName: "-",
      hasActivePlan: true,
    };
  }

  // 2. Jika belum punya rencana aktif, siapkan profil & semester untuk onboarding
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  await upsertProfileTimezone(supabase, data.user.id, timezone);
  const semester = await ensureActiveSemester(supabase, data.user.id);

  return {
    userId: data.user.id,
    email: data.user.email ?? "-",
    semesterId: semester?.id ?? "",
    semesterName: semester?.name ?? "-",
    hasActivePlan: false,
  };
}

export default function AuthGate() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [hydrated, setHydrated] = useState(false);
  const [sessionState, setSessionState] = useState<ActiveSessionState | null>(null);

  useEffect(() => {
    let cancelled = false;

    void fetchSessionState(supabase)
      .then((nextState) => {
        if (cancelled) return;
        if (nextState?.hasActivePlan) {
          window.location.replace("/hari-ini");
          return;
        }
        setSessionState(nextState);
        setHydrated(true);
      })
      .catch(() => {
        if (cancelled) return;
        setSessionState(null);
        setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  async function refreshSession() {
    const nextState = await fetchSessionState(supabase);
    if (nextState?.hasActivePlan) {
      window.location.replace("/hari-ini");
      return;
    }
    setSessionState(nextState);
    setHydrated(true);
  }

  async function logout() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSessionState(null);
    window.location.replace("/");
  }

  if (!hydrated) {
    return (
      <main className="grid min-h-screen place-items-center bg-cream">
        <div
          className="h-10 w-10 rounded-full border-4 border-moss border-t-transparent soft-pulse"
          aria-label="Memuat Study Planner"
        />
      </main>
    );
  }

  if (!sessionState) {
    return <AuthLanding onAuthenticated={() => void refreshSession()} />;
  }

  return (
    <OnboardingWizard
      supabase={supabase}
      userId={sessionState.userId}
      semesterId={sessionState.semesterId}
      onLogout={logout}
    />
  );
}