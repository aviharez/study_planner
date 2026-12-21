import type { SupabaseClient } from "@supabase/supabase-js";
import type { KrsExtractionResult } from "./extraction";

export type StoreKrsResult = {
  path?: string;
  documentId?: string;
  warning?: string;
};

export async function storeKrsDocument(
  supabase: SupabaseClient | null,
  file: File,
  extraction: KrsExtractionResult,
  semesterId?: string,
): Promise<StoreKrsResult> {
  if (!supabase) return { warning: "" };

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { warning: "" };

  if (!semesterId) {
    return {
      warning: "Berkas belum disimpan karena semester aktif belum tersedia. Hasil baca tetap aman.",
    };
  }

  // 1. Upload file ke bucket "krs" dalam folder user_id
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
  const path = `${authData.user.id}/${crypto.randomUUID()}-${safeName}`;

  const upload = await supabase.storage.from("krs").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });

  if (upload.error) {
    return {
      warning:
        "Hasil sudah terbaca, tetapi berkas asli belum berhasil disimpan. Kamu bisa mencobanya lagi nanti.",
    };
  }

  // 2. Simpan metadata ekstraksi ke tabel krs_documents
  const inserted = await supabase
    .from("krs_documents")
    .insert({
      semester_id: semesterId,
      user_id: authData.user.id,
      storage_path: path,
      file_name: file.name,
      mime_type: file.type,
      file_size: file.size,
      extraction_status: "completed",
      extraction_source: extraction.source,
      extraction_confidence: extraction.confidence,
      ocr_confidence: extraction.ocrConfidence ?? null,
      needs_verification: extraction.needsVerification,
      academic_period: extraction.academicPeriod ?? null,
      total_courses: extraction.totalCourses ?? null,
      total_credits: extraction.totalCredits ?? null,
      page_count: extraction.pageCount,
      extracted_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  // 3. Rollback: hapus file di storage jika insert DB gagal
  if (inserted.error) {
    try {
      await supabase.storage.from("krs").remove([path]);
    } catch {
      return {
        warning:
          "Metadata KRS belum tercatat. Berkas asli belum berhasil dibersihkan; coba simpan lagi nanti.",
      };
    }
    return {
      warning: "Berkas asli tidak sepenuhnya tersimpan dan sudah dihapus. Hasil baca tetap aman.",
    };
  }

  return { path, documentId: inserted.data?.id };
}