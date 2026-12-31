"use client";

import Link from "next/link";
import { BookOpen, CalendarDays, ListChecks, LogOut, UserRound } from "lucide-react";

export type MainView = "hari-ini" | "jadwal-belajar" | "mata-kuliah" | "profil";

const navigationItems = [
  { key: "hari-ini", label: "Hari Ini", mobileLabel: "Hari", href: "/hari-ini", icon: CalendarDays },
  { key: "jadwal-belajar", label: "Jadwal Belajar", mobileLabel: "Jadwal Belajar", href: "/jadwal-belajar", icon: ListChecks },
  { key: "mata-kuliah", label: "Mata Kuliah", mobileLabel: "Kuliah", href: "/mata-kuliah", icon: BookOpen },
  { key: "profil", label: "Profil", mobileLabel: "Profil", href: "/profil", icon: UserRound },
] as const;

export function MainNavigation({ view }: { view: MainView }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md rounded-[1.25rem] border border-ink/10 bg-cream/95 p-1.5 shadow-[0_12px_30px_rgba(23,37,31,.15)] lg:inset-x-auto lg:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] lg:left-1/2 lg:w-[min(39rem,calc(100vw-2rem))] lg:max-w-none lg:-translate-x-1/2 lg:border-ink/20 lg:bg-moss lg:shadow-[0_18px_45px_rgba(23,37,31,.28)]"
    >
      <div className="grid min-w-0 grid-flow-dense grid-cols-4 gap-1 lg:gap-1.5">
        {navigationItems.map(({ key, label, mobileLabel, href, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            aria-label={label}
            title={label}
            className={`relative inline-flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.9rem] px-1.5 py-1.5 text-[10px] font-semibold leading-none transition-colors sm:px-2 sm:text-xs lg:flex-row lg:justify-center lg:gap-2 lg:px-3 lg:py-2.5 lg:text-sm ${
              view === key
                ? "bg-moss text-cream lg:bg-cream lg:text-ink"
                : "text-ink/70 hover:bg-sage/60 hover:text-ink lg:text-cream/70 lg:hover:bg-cream/10 lg:hover:text-cream"
            }`}
            aria-current={view === key ? "page" : undefined}
          >
            <Icon size={18} strokeWidth={2} aria-hidden="true" />
            <span className="truncate lg:hidden">{mobileLabel}</span>
            <span className="hidden lg:inline">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function PageFrame({
  view,
  onLogout,
  children,
}: {
  view: MainView;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen max-w-full overflow-x-hidden bg-cream px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 text-ink sm:px-8 sm:pt-8 lg:px-10 lg:pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pt-5">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-4 lg:border-b lg:border-ink/10 lg:pb-6">
          <Link
            href="/hari-ini"
            className="flex items-center gap-2 text-lg font-bold tracking-[-0.04em] transition hover:text-moss"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl text-cream">
              <img src="/Logo-study-planner.png" alt="Study Planner" className="h-15 w-20 object-contain" />
            </span>
            Study Planner
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-ink/15 bg-white/70 px-3 text-sm font-semibold transition hover:bg-sage"
          >
            <LogOut size={15} aria-hidden="true" /> Keluar
          </button>
        </header>

        <MainNavigation view={view} />
        <div className="mt-10">{children}</div>
      </div>
    </main>
  );
}

export function MainLoading({ view }: { view: MainView }) {
  return (
    <main className="min-h-[100dvh] bg-cream px-4 pt-5 text-ink sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <MainNavigation view={view} />
        <div className="mt-16 flex items-center gap-3 text-sm font-semibold text-coral">
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-coral border-t-transparent" />
          Memuat halaman...
        </div>
      </div>
    </main>
  );
}