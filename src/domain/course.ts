// Satu baris mata kuliah hasil baca KRS
export type Course = {
  id: string;
  name: string;               // Contoh: "Basis Data"
  credits: number;            // Jumlah SKS, contoh: 3
  confidence?: number;        // Tingkat keyakinan sistem (0 sampai 1)
  needsVerification?: boolean;// True jika user sebaiknya cek ulang
};

// Jika nama matkul sama tapi SKS-nya terbaca beda (misal 2 dan 3)
export type KrsConflict = {
  identity: string;
  field: string;
  values: string[];
};

// Info ringkas hasil pembacaan dokumen KRS
export type KrsExtractionMetadata = {
  source: "pdf-text" | "ocr" | "manual";
  status: "pending" | "processing" | "completed" | "failed" | "manual";
  confidence: number;
  ocrConfidence?: number;
  needsVerification: boolean;
  academicPeriod?: string;    // Contoh: "Ganjil 2024/2025"
  totalCourses?: number;
  totalCredits?: number;
  pageCount?: number;
  rawTextLength?: number;
  conflicts: KrsConflict[];
  error?: string;
};