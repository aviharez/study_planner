"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { mapAuthError } from "./errors";

type AuthMode = "masuk" | "daftar" | "atur-ulang";

function isRecoveryUrl() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return (
    window.location.hash.includes("type=recovery") ||
    params.get("recovery") === "1"
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-coral">
      {message}
    </p>
  );
}

/** Renders the Study Planner sign-up, sign-in, and password recovery card backed by Supabase Auth. */
export default function AuthPanel({ onAuthenticated }: { onAuthenticated: () => void }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const onAuthenticatedRef = useRef(onAuthenticated);
  const suppressAutoAuthRef = useRef(false);
  const [mode, setMode] = useState<AuthMode>(() => {
  if (isRecoveryUrl()) return "atur-ulang";
  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("auth_error") === "recovery"
  ) {
    return "masuk";
  }
  return "daftar";
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirm?: string;
  }>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("auth_error") === "recovery"
      ? "Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa. Coba kirim ulang."
      : "",
  );

  useEffect(() => {
    onAuthenticatedRef.current = onAuthenticated;
  }, [onAuthenticated]);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session && !isRecoveryUrl())
        onAuthenticatedRef.current();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("atur-ulang");
        setMessage("Buat kata sandi baru untuk akun kamu.");
        return;
      }
      if (isRecoveryUrl() || suppressAutoAuthRef.current) return;
      if (session) onAuthenticatedRef.current();
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  function changeMode(next: AuthMode) {
    setMode(next);
    setMessage("");
    setFieldErrors({});
  }

  function validate() {
    const errors: typeof fieldErrors = {};
    if (mode !== "atur-ulang") {
      if (!email.trim()) errors.email = "Email wajib diisi.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        errors.email = "Format email belum benar. Contoh: nama@kampus.ac.id";
    }
    if (!password) errors.password = "Kata sandi wajib diisi.";
    else if (password.length < 6) errors.password = "Kata sandi minimal 6 karakter.";
    if (mode === "atur-ulang" && password !== confirmPassword)
      errors.confirm = "Kata sandi baru belum sama.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate()) return setMessage("");
    if (!supabase) {
      setMessage("Layanan akun belum dikonfigurasi.");
      return;
    }
    setBusy(true);
    setMessage("");
    if (mode === "atur-ulang") {
      const result = await supabase.auth.updateUser({ password });
      setBusy(false);
      if (result.error) return setMessage(mapAuthError(result.error));
      await supabase.auth.signOut();
      window.history.replaceState(null, "", "/");
      setMode("masuk");
      setPassword("");
      setConfirmPassword("");
      return setMessage("Kata sandi sudah diperbarui. Silakan masuk kembali.");
    }
    if (mode === "daftar") {
      suppressAutoAuthRef.current = true;
      try {
        const result = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (result.error) {
          setBusy(false);
          return setMessage(mapAuthError(result.error));
        }
        if (result.data.session) {
          await supabase.auth.signOut();
        }
        setBusy(false);
        setMode("masuk");
        setPassword("");
        return setMessage(
          result.data.session
            ? "Pendaftaran berhasil. Silakan masuk."
            : "Pendaftaran berhasil. Periksa email untuk konfirmasi.",
        );
      } finally {
        suppressAutoAuthRef.current = false;
      }
    }

    const result = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) {
      setMessage(mapAuthError(result.error));
    } else if (result.data.session) {
      onAuthenticated();
    }
  }

  async function resetPassword() {
    if (!supabase || !email)
      return setMessage(
        supabase ? "Masukkan email terlebih dahulu." : "Layanan akun belum dikonfigurasi.",
      );
    setBusy(true);
    const result = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/?recovery=1`,
    });
    setBusy(false);
    setMessage(
      result.error
        ? mapAuthError(result.error)
        : "Tautan untuk mengatur ulang kata sandi sudah dikirim.",
    );
  }

  return (
    <div className="rounded-[2rem] border border-ink/15 bg-cream/90 p-6 shadow-soft sm:p-8">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#56403A] text-cream">
          <LockKeyhole size={19} />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-[-0.03em] text-moss">
            {mode === "daftar"
              ? "Daftar akun baru"
              : mode === "masuk"
                ? "Masuk ke akunmu"
                : "Atur ulang kata sandi"}
          </h2>
          <p className="mt-1 text-sm text-moss/80">
            {supabase
              ? "Selamat Datang, mari susun jadwal belajar mandiri."
              : "Layanan akun belum dikonfigurasi di lingkungan ini."}
          </p>
        </div>
      </div>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {mode !== "atur-ulang" && (
          <div>
            <label htmlFor="auth-email" className="block text-sm font-semibold">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
              placeholder="nama@kampus.ac.id"
              className="mt-2 h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base font-normal outline-none transition placeholder:text-ink/35 focus:border-moss"
            />
            <FieldError id="auth-email-error" message={fieldErrors.email} />
          </div>
        )}
        <div>
          <label htmlFor="auth-password" className="block text-sm font-semibold">
            {mode === "atur-ulang" ? "Kata sandi baru" : "Kata sandi"}
          </label>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "masuk" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "auth-password-error" : undefined}
              placeholder="Minimal 6 karakter"
              className="mt-2 h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base font-normal outline-none transition placeholder:text-ink/35 focus:border-moss pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
              className="absolute bottom-1 right-1 grid h-10 w-10 place-items-center rounded-lg text-ink/50 hover:text-ink"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <FieldError id="auth-password-error" message={fieldErrors.password} />
        </div>
        {mode === "atur-ulang" && (
          <div>
            <label htmlFor="auth-confirm" className="block text-sm font-semibold">
              Ulangi kata sandi baru
            </label>
            <input
              id="auth-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.confirm)}
              aria-describedby={fieldErrors.confirm ? "auth-confirm-error" : undefined}
              placeholder="Ulangi kata sandi"
              className="mt-2 h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base font-normal outline-none transition placeholder:text-ink/35 focus:border-moss"
            />
            <FieldError id="auth-confirm-error" message={fieldErrors.confirm} />
          </div>
        )}
        {message && (
          <p
            role="status"
            className={`rounded-xl p-3 text-sm leading-5 ${
              message.startsWith("Pendaftaran berhasil") ||
              message.startsWith("Kata sandi sudah") ||
              message.startsWith("Tautan untuk mengatur")
                ? "bg-emerald-50 text-emerald-900"
                : "bg-coral/10 text-ink"
            }`}
          >
            {message}
          </p>
        )}
        <Button
          disabled={busy}
          type="submit"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#56403A] px-4 font-semibold text-cream transition hover:bg-[#43322D] disabled:cursor-wait disabled:opacity-60"
        >
          {busy
            ? "Menyiapkan..."
            : mode === "daftar"
              ? "Buat akun"
              : mode === "atur-ulang"
                ? "Simpan kata sandi baru"
                : "Masuk"}
        </Button>
      </form>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={() => changeMode(mode === "masuk" ? "daftar" : "masuk")}
          className="font-semibold text-ink/65 underline-offset-4 hover:underline"
        >
          {mode === "atur-ulang"
            ? "Kembali ke masuk"
            : mode === "daftar"
              ? "Sudah punya akun? Masuk"
              : "Belum punya akun? Daftar"}
        </button>
        {mode === "masuk" && (
          <button
            type="button"
            onClick={resetPassword}
            className="text-ink/65 underline-offset-4 hover:underline"
          >
            Lupa kata sandi?
          </button>
        )}
      </div>
      {!supabase && (
        <p className="mt-6 rounded-xl bg-sand p-3 text-sm leading-5 text-ink/70" role="alert">
          Tambahkan konfigurasi Supabase untuk masuk atau membuat akun.
        </p>
      )}
    </div>
  );
}
