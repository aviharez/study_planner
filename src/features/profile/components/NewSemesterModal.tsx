"use client";

export default function NewSemesterModal({
  open,
  reuse,
  onReuseChange,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  reuse: boolean;
  onReuseChange: (reuse: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-ink/30 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-semester-title"
        className="w-full max-w-md rounded-[1.5rem] bg-cream p-6"
      >
        <h2 id="new-semester-title" className="text-2xl font-bold tracking-[-0.04em]">
          Mulai Semester Baru
        </h2>
        <p className="mt-3 text-sm leading-6 text-ink/65">
          Semester sebelumnya tetap tersimpan sebagai riwayat.
        </p>
        <label className="mt-5 flex items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={reuse}
            onChange={(event) => onReuseChange(event.target.checked)}
          />{" "}
          Gunakan preferensi belajar sebelumnya
        </label>
        <p className="mt-3 text-sm leading-6 text-ink/65">
          Jika dipilih, preferensi perilaku belajar akan digunakan kembali; jadwal kuliah dan waktu
          belajar tersedia tetap perlu disesuaikan untuk semester baru. Jika tidak dipilih, semua
          preferensi perlu diatur lagi.
        </p>
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 flex-1 rounded-xl bg-moss px-4 text-sm font-semibold text-cream"
          >
            Lanjutkan
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 flex-1 rounded-xl border border-ink/15 px-4 text-sm font-semibold"
          >
            Batal
          </button>
        </div>
      </section>
    </div>
  );
}
