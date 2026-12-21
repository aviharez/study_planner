/** Translates raw Supabase Auth error messages into natural Bahasa Indonesia. */
export function mapAuthError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("invalid login credentials")) return "Email atau kata sandi salah.";
  if (message.includes("user already registered")) return "Email ini sudah terdaftar. Coba masuk.";
  if (message.includes("password should be at least") || message.includes("password must be"))
    return "Kata sandi minimal 6 karakter.";
  if (message.includes("email not confirmed")) return "Konfirmasi email sebelum masuk.";
  if (message.includes("rate limit") || message.includes("too many"))
    return "Terlalu banyak percobaan. Coba lagi beberapa saat.";
  if (message.includes("invalid email")) return "Periksa kembali alamat email.";
  return "Akun belum berhasil diproses. Periksa kembali data lalu coba lagi.";
}
