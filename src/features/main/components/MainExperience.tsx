"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import CoursesView from "./CoursesView"
import { MainLoading, PageFrame, type MainView } from "./PageFrame";
import TodayView from "./TodayView";
import { loadMainData, type MainData } from "@/features/main/data";
import { persistAdaptedPlan, saveWeeklyEvaluation } from "@/app/actions/adaption";
import { adaptStudyPlan, type WeeklyEvaluation } from "@/features/planning/adaption";
import { dateInTimeZone, weekStart } from "@/lib/date";
import PlanView from "./PlanView";
import ProfileView from "@/features/profile/ProfileView";

export default function MainExperience({ view }: { view: MainView }) {
  const [data, setData] = useState<MainData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void loadMainData()
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          window.location.replace("/");
          return;
        }
        setData(result);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) window.location.replace("/");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !data) return <MainLoading view={view} />;

  const activeData = data;

async function adaptPlan(evaluation: WeeklyEvaluation) {
  const currentPlan = activeData.setup.studyPlan;
  const today = dateInTimeZone(new Date(), activeData.setup.timezone);
  const result = adaptStudyPlan({
    data: activeData.setup,
    plan: currentPlan,
    today,
    evaluation,
  });

  const evalResult = await saveWeeklyEvaluation({
    ...evaluation,
    weekStart: weekStart(today),
  });
  if (!evalResult.ok) return evalResult;

  const persisted = await persistAdaptedPlan({
    sourcePlanId: activeData.remotePlanId,
    plan: result.plan,
  });
  if (!persisted.ok) return persisted;

  result.plan.remoteId = persisted.remotePlanId;
  setData({
    ...activeData,
    remotePlanId: persisted.remotePlanId ?? activeData.remotePlanId,
    setup: {
      ...activeData.setup,
      studyPlan: result.plan,
    },
  });

  return {
    ok: true,
    message: result.changes.length
      ? "Rencanamu diperbarui dengan beberapa penyesuaian."
      : "Evaluasi tersimpan. Rencana tetap sama karena belum ada perubahan yang aman.",
  };
}

  function logout() {
    const supabase = createSupabaseBrowserClient();
    void supabase?.auth.signOut().finally(() => window.location.replace("/"));
  }

  if (view === "mata-kuliah") {
    return <CoursesView data={data} onLogout={logout} />;
  }

  if (view === "jadwal-belajar") {
    return <PlanView data={activeData} onLogout={logout} onAdapt={adaptPlan} />;
  }

  if (view === "profil") {
     return (
       <PageFrame view={view} onLogout={logout}>
         <ProfileView
           data={activeData}
           onLogout={logout}
           onSetupUpdated={(nextSetup, nextPlanId) =>
           setData({
              ...activeData,
              setup: nextSetup,
              remotePlanId: nextPlanId ?? activeData.remotePlanId,
           })
          }
        />
      </PageFrame>
     );
   }

  return <TodayView data={data} onLogout={logout} />;
}