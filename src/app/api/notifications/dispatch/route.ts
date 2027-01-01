import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import * as webpush from "web-push";
import type { AcademicEvent } from "@/domain/evaluation";
import { dateInTimeZone } from "@/lib/date";

function currentMinutesInZone(now: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return Number(map.hour) * 60 + Number(map.minute);
  } catch {
    return now.getUTCHours() * 60 + now.getUTCMinutes();
  }
}

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

function daysBetween(fromDate: string, toDate: string) {
  return Math.round(
    (Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000,
  );
}

function configureVapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@studyplanner.local";
  if (!publicKey || !privateKey) {
    throw new Error("VAPID key belum tersedia.");
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function GET(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ message: "Supabase service key belum tersedia." }, { status: 503 });
  }

  try {
    configureVapid();
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "VAPID error" },
      { status: 503 },
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const { data: subscriptions, error: subError } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, lead_minutes, notify_agendas");

  if (subError) {
    return NextResponse.json({ message: "Gagal membaca langganan." }, { status: 500 });
  }
  if (!subscriptions || subscriptions.length === 0) {
    return NextResponse.json({ ok: true, checkedUsers: 0, sent: 0 });
  }

  // Kelompokkan perangkat/browser per user_id
  const subsByUser = new Map<string, typeof subscriptions>();
  for (const sub of subscriptions) {
    const list = subsByUser.get(sub.user_id) ?? [];
    list.push(sub);
    subsByUser.set(sub.user_id, list);
  }

  const now = new Date();
  let sentCount = 0;

  for (const [userId, userSubs] of subsByUser) {
    const { data: semester } = await admin
      .from("semesters")
      .select("id, setup_payload")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!semester?.id) continue;

        // Di bagian baca payload semester, ikut ambil courses:
    const payload = (semester.setup_payload ?? {}) as {
      timezone?: string;
      courses?: Array<{ id: string; name: string }>;
      academicEvents?: AcademicEvent[];
    };
    const courseNames = new Map((payload.courses ?? []).map((c) => [c.id, c.name]));
    const timeZone = payload.timezone || "Asia/Jakarta";
    const today = dateInTimeZone(now, timeZone);
    const nowMinutes = currentMinutesInZone(now, timeZone);

    const { data: activePlan } = await admin
      .from("study_plans")
      .select("id")
      .eq("user_id", userId)
      .eq("semester_id", semester.id)
      .eq("status", "active")
      .order("generated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const maxLead = Math.max(...userSubs.map((s) => s.lead_minutes));
    const notificationsToSend: Array<{
      dedupeKey: string;
      title: string;
      body: string;
      url: string;
    }> = [];

    // 1. Cek sesi belajar hari ini yang mendekati jam mulai
    if (activePlan?.id) {
      const { data: todaySessions } = await admin
        .from("study_sessions")
        .select("session_key, course_name, start_time, end_time, study_method")
        .eq("study_plan_id", activePlan.id)
        .eq("session_date", today)
        .eq("status", "planned");

      for (const session of todaySessions ?? []) {
        const startMin = toMinutes(String(session.start_time));
        const diff = startMin - nowMinutes;
        if (diff > 0 && diff <= maxLead) {
          notificationsToSend.push({
            dedupeKey: `session:${session.session_key}`,
            title: `Sesi belajar dalam ${diff} menit`,
            body: `${session.course_name} (${String(session.start_time).slice(0, 5)}–${String(session.end_time).slice(0, 5)})${session.study_method ? ` · ${session.study_method}` : ""}`,
            url: "/hari-ini",
          });
        }
      }
    }

    // 2. Cek agenda akademik H-1 dan Hari-H
    const wantsAgenda = userSubs.some((s) => s.notify_agendas);
    if (wantsAgenda && Array.isArray(payload.academicEvents)) {
      for (const event of payload.academicEvents) {
        if (!event.date) continue;
        const daysLeft = daysBetween(today, event.date);
                if (daysLeft === 0 || daysLeft === 1) {
          const courseName = courseNames.get(event.courseId);
          notificationsToSend.push({
            dedupeKey: `agenda:${event.id}:${event.date}:h${daysLeft}`,
            title: `${daysLeft === 0 ? "Agenda hari ini" : "Agenda besok"}${courseName ? `: ${courseName}` : ""}`,
            body: `${event.type}${event.title ? ` · ${event.title}` : ""} (${event.date})`,
            url: "/jadwal-belajar",
          });
        }
      }
    }

    if (notificationsToSend.length === 0) continue;

    // 3. Filter yang belum pernah dikirim lewat notification_logs
    const { data: alreadySent } = await admin
      .from("notification_logs")
      .select("dedupe_key")
      .eq("user_id", userId)
      .in(
        "dedupe_key",
        notificationsToSend.map((n) => n.dedupeKey),
      );

    const sentKeys = new Set((alreadySent ?? []).map((row) => row.dedupe_key));
    const pending = notificationsToSend.filter((n) => !sentKeys.has(n.dedupeKey));

    for (const item of pending) {
      let delivered = false;
      for (const sub of userSubs) {
        if (item.dedupeKey.startsWith("agenda:") && !sub.notify_agendas) continue;
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ title: item.title, body: item.body, url: item.url }),
          );
          delivered = true;
        } catch (err: unknown) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      }

      if (delivered) {
        await admin.from("notification_logs").insert({
          user_id: userId,
          dedupe_key: item.dedupeKey,
        });
        sentCount += 1;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    checkedUsers: subsByUser.size,
    sent: sentCount,
  });
}