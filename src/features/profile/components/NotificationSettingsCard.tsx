"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import {
  getNotificationSettings,
  removePushSubscription,
  savePushSubscription,
  updateNotificationPreferences,
} from "@/app/actions/notifications";
import {
  isPushSupported,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from "@/features/notifications/push-client";

export default function NotificationSettingsCard() {
  const [supported, setSupported] = useState(true);
  const [active, setActive] = useState(false);
  const [leadMinutes, setLeadMinutes] = useState<5 | 10 | 15>(10);
  const [notifyAgendas, setNotifyAgendas] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

useEffect(() => {
  let cancelled = false;

  void getNotificationSettings().then((settings) => {
    if (cancelled) return;
    setSupported(isPushSupported());
    setActive(settings.active);
    setLeadMinutes(settings.leadMinutes === 10 || settings.leadMinutes === 15 ? settings.leadMinutes : 5);
    setNotifyAgendas(settings.notifyAgendas);
  });

  return () => {
    cancelled = true;
  };
}, []);

  async function enablePush() {
    setBusy(true);
    setMessage("");
    try {
      const sub = await subscribeBrowserPush();
      const result = await savePushSubscription({
        ...sub,
        leadMinutes,
        notifyAgendas,
      });
      if (result.ok) setActive(true);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mengaktifkan notifikasi.");
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    setMessage("");
    try {
      const endpoint = await unsubscribeBrowserPush();
      const result = await removePushSubscription(endpoint);
      if (result.ok) setActive(false);
      setMessage(result.message);
    } finally {
      setBusy(false);
    }
  }

  async function savePrefs(nextLead: 5 | 10 | 15, nextAgendas: boolean) {
    setLeadMinutes(nextLead);
    setNotifyAgendas(nextAgendas);
    if (!active) return;
    const result = await updateNotificationPreferences({
      leadMinutes: nextLead,
      notifyAgendas: nextAgendas,
    });
    setMessage(result.message);
  }

  return (
    <section className="mt-6 rounded-[1.75rem] border border-ink/10 bg-white/80 p-6 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-moss">Pengingat Belajar</p>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em]">
            Notifikasi Web Push
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink/60">
            Dapatkan pengingat sesi belajar dan agenda akademik langsung di browser perangkatmu,
            meskipun tab Study Planner sedang ditutup.
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            active ? "bg-sage text-moss" : "bg-sand text-ink/60"
          }`}
        >
          {active ? <Bell size={13} /> : <BellOff size={13} />}
          {active ? "Aktif" : "Belum aktif"}
        </span>
      </div>

      {!supported ? (
        <p className="mt-4 rounded-xl bg-sand p-3 text-sm text-ink/70">
          Browser ini belum mendukung Web Push. Jika memakai iPhone/iPad, tambahkan Planity ke
          Home Screen terlebih dahulu agar notifikasi tersedia.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Ingatkan sebelum sesi dimulai
              <select
                value={leadMinutes}
                onChange={(e) =>
                  void savePrefs(Number(e.target.value) as 5 | 10 | 15, notifyAgendas)
                }
                className="mt-2 min-h-11 w-full rounded-xl border border-ink/15 bg-cream px-3 text-sm font-normal"
              >
                <option value={5}>5 menit sebelumnya</option>
                <option value={10}>10 menit sebelumnya</option>
                <option value={15}>15 menit sebelumnya</option>
              </select>
            </label>

            <label className="flex items-center gap-3 rounded-xl border border-ink/10 bg-cream px-4 py-3 text-sm font-semibold sm:mt-7">
              <input
                type="checkbox"
                checked={notifyAgendas}
                onChange={(e) => void savePrefs(leadMinutes, e.target.checked)}
              />
              Ingatkan agenda akademik (H-1 &amp; Hari-H)
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!active ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void enablePush()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-moss px-5 text-sm font-semibold text-cream hover:bg-dark_b disabled:opacity-50"
              >
                <Bell size={16} />
                {busy ? "Menyiapkan..." : "Aktifkan Notifikasi"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void disablePush()}
                  className="min-h-11 rounded-xl border border-ink/15 px-4 text-sm font-semibold hover:bg-sage/40 disabled:opacity-50"
                >
                  Matikan Notifikasi
                </button>
              </>
            )}

            {message && (
              <p role="status" className="text-sm text-ink/65">
                {message}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}