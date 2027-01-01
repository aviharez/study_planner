/** Translates raw Supabase Auth error messages into natural Bahasa Indonesia. */
export function mapAuthError(error: unknown) {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "").toLowerCase()
      : "";
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status)
      : 0;
  const message = rawMessage.toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login credentials"))
    return "Email atau kata sandi salah.";
  if (code === "user_already_exists" || message.includes("user already registered"))
    return "Email ini sudah terdaftar. Coba masuk.";
  if (
    code === "weak_password" ||
    message.includes("password should be at least") ||
    message.includes("password must be")
  )
    return "Kata sandi minimal 6 karakter.";
  if (code === "email_not_confirmed" || message.includes("email not confirmed"))
    return "Konfirmasi email sebelum masuk.";
  if (
    status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    message.includes("rate limit") ||
    message.includes("too many")
  )
    return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  if (
    code === "email_address_invalid" ||
    code === "validation_failed" ||
    message.includes("invalid email") ||
    (message.includes("email address") && message.includes("invalid"))
  )
    return "Alamat email tidak bisa dipakai. Gunakan email aktif, misalnya email kampus atau Gmail.";
  if (code === "email_address_not_authorized")
    return "Email konfirmasi belum bisa dikirim ke alamat ini. Coba lagi nanti atau gunakan email lain.";
  if (code === "signup_disabled" || code === "email_provider_disabled")
    return "Pendaftaran akun sedang ditutup.";
  if (message.includes("failed to fetch") || message.includes("network"))
    return "Gagal terhubung ke server akun. Periksa koneksi atau konfigurasi Supabase.";
  if (status >= 500) return "Server akun sedang bermasalah. Coba lagi beberapa menit lagi.";
  return `Akun belum berhasil diproses. Coba lagi sebentar lagi${code ? ` (kode: ${code})` : ""}.`;
}
