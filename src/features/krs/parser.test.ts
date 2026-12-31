import assert from "node:assert/strict";
import test from "node:test";
import { mergeOcrResults } from "./extraction";
import { deduplicateKrsCandidates, isLikelyKrsDocument, parseKrsText } from "./parser";

test("menerima dokumen KRS lengkap dengan header dan daftar mata kuliah", () => {
  const raw = `
    KARTU RENCANA STUDI (KRS)
    KRS SEMESTER GANJIL 2026/2027
    Nama: Sofi | NIM: 22552011001 | Program Studi: Teknik Informatika
    No | Kode | Mata Kuliah | SKS | Status
    1. IF101 Algoritma dan Pemrograman 3 Approved
    2. IF102 Basis Data 3 Approved
    3. IF103 Jaringan Komputer 3 Approved
    Jumlah Mata Kuliah: 3 | Total 9 SKS
  `;
  const parsed = parseKrsText(raw);
  assert.equal(isLikelyKrsDocument(raw, parsed), true);
  assert.equal(parsed.candidates.length, 3);
});

test("menerima tangkapan layar tabel KRS terpotong yang memiliki kode mata kuliah", () => {
  const raw = `
    1. TIF201 Kecerdasan Buatan 3
    2. TIF202 Rekayasa Perangkat Lunak 3
  `;
  const parsed = parseKrsText(raw);
  assert.equal(isLikelyKrsDocument(raw, parsed), true);
});

test("menolak file di luar KRS seperti struk, makalah, atau teks kosong", () => {
  const receipt = `
    TOKO KOPI NUSANTARA
    Struk Pembelian #4421
    1. Kopi Susu Gula Aren 2
    2. Roti Bakar Coklat 1
    Terima kasih telah berkunjung
  `;
  const essay = `
    BAB I PENDAHULUAN
    1. Latar Belakang Masalah
    Penelitian ini membahas efektivitas manajemen waktu mahasiswa di era digital.
    2. Rumusan Masalah
    Bagaimana cara menyusun jadwal belajar yang adaptif setiap minggu?
  `;
  const empty = "";

  assert.equal(isLikelyKrsDocument(receipt, parseKrsText(receipt)), false);
  assert.equal(isLikelyKrsDocument(essay, parseKrsText(essay)), false);
  assert.equal(isLikelyKrsDocument(empty, parseKrsText(empty)), false);
});

test("menggabungkan kandidat ganda akibat typo OCR ringan tanpa menyatukan seri matkul berbeda", () => {
  const { candidates } = deduplicateKrsCandidates([
    { id: "1", name: "Pemrograman Mobile II", credits: 3, confidence: 0.9 },
    { id: "2", name: "Pemrograman Mobile Il", credits: 3, confidence: 0.7 },
    { id: "3", name: "Pemrograman Mobile 11", credits: 3, confidence: 0.65 },
    { id: "4", name: "Sistem Informasi Enterprise", credits: 3, confidence: 0.9 },
    { id: "5", name: "Sistem lnformasi Enterprise", credits: 3, confidence: 0.7 },
    { id: "6", name: "Pra Skripsi", credits: 3, confidence: 0.85 },
    { id: "7", name: "Pra Skrips1", credits: 3, confidence: 0.6 },
    { id: "8", name: "Project Integration Methodology of Excellence", credits: 3, confidence: 0.9 },
    { id: "9", name: "Project lntegration Methodology of Excelence", credits: 3, confidence: 0.65 },
    { id: "10", name: "Algoritma I", credits: 3, confidence: 0.9 },
    { id: "11", name: "Algoritma II", credits: 3, confidence: 0.9 },
  ]);

  assert.deepEqual(
    candidates.map((c) => c.name),
    [
      "Pemrograman Mobile II",
      "Sistem Informasi Enterprise",
      "Pra Skripsi",
      "Project Integration Methodology of Excellence",
      "Algoritma I",
      "Algoritma II",
    ],
  );
});

test("mergeOcrResults memakai varian lengkap tanpa tercemar duplikat typo varian lain", () => {
  const cleanLeft = `
    KRS SEMESTER GANJIL 2026/2027
    1. IF-U08 Pra Skripsi 7 3 Approved (*T)
    2. IF-034 Project Integration Methodology of Excellence 7 3 Approved (*T)
    3. IF-P02 Sistem Informasi Enterprise 5 3 Approved (*T)
    4. IF-024 Pemrograman Mobile II 5 3 Approved (*T)
    5. IF-027 Sistem Mikroprosesor 5 3 Approved (*T)
    6. IF-U06 Bahasa Indonesia 5 2 Approved (*T)
    7. IF-U09 Skripsi 8 5 Approved (*T)
    7 Mata Kuliah 22 SKS
  `;
  const noisyWhole = `
    KRS SEMESTER GANJIL 2026/2027
    1. IF-U08 Pra Skrips1 7 3 Approved (*T)
    2. IF-034 Project Integration Methodolgy of Excelence 7 3 Approved (*T)
    3. IF-P02 Sistem lnformasi Enterprise 5 3 Approved (*T)
  `;

  const merged = mergeOcrResults([
    { text: noisyWhole, confidence: 0.72, parsed: parseKrsText(noisyWhole) },
    { text: cleanLeft, confidence: 0.88, parsed: parseKrsText(cleanLeft) },
  ]);

  assert.equal(merged.parsed.candidates.length, 7);
  assert.equal(merged.parsed.totalCourses, 7);
  assert.equal(merged.parsed.totalCredits, 22);
});
