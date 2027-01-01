import Groq from "groq-sdk";
import {
  llmScheduleInputSchema,
  llmScheduleResultSchema,
  type LlmScheduleInput,
  type LlmScheduleResult,
} from "@/features/ai/provider";

const DEFAULT_MODEL = "openai/gpt-oss-120b";

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sessions"],
  properties: {
    sessions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["slotId", "courseId", "studyMethod", "goal"],
        properties: {
          slotId: { type: "string" },
          courseId: { type: "string" },
          studyMethod: { type: "string" },
          goal: { type: "string" },
        },
      },
    },
  },
} as const;

function getReasoningEffort() {
  const value = process.env.GROQ_REASONING_EFFORT ?? "medium";
  return ["low", "medium", "high"].includes(value) ? value : "medium";
}

export class GroqAiProvider {
  private readonly client: Groq;

  constructor() {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY belum tersedia di server.");
    }
    this.client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  async scheduleStudySessions(input: LlmScheduleInput): Promise<LlmScheduleResult> {
    const safeInput = llmScheduleInputSchema.parse(input);
    const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
    const isReasoningModel = model.includes("gpt-oss") || model.includes("qwen");

    const requestPayload: Record<string, unknown> = {
      model,
      messages: [
        {
          role: "system",
          content:
            "Kamu adalah asisten perencana studi mahasiswa. Tugasmu menyusun jadwal belajar 4 minggu berdasarkan data KRS, skor prioritas SAW, kebiasaan belajar, dan agenda akademik.\n" +
            "ATURAN WAJIB:\n" +
            "1. Pilih HANYA slotId dari daftar availableSlots dan courseId dari daftar courses.\n" +
            "2. Setiap slotId hanya boleh dipakai maksimal SATU kali (tidak boleh dobel).\n" +
            "3. BATAS KERAS PER MINGGU: Untuk SETIAP minggu (week 1, 2, 3, dan 4 masing-masing secara terpisah), jumlah slotId yang kamu pilih TIDAK BOLEH melebihi maxSessionsPerWeek, dan total menit per tanggal tidak boleh melebihi dailyMaximumMinutes.\n" +
            "4. PEMBAGIAN SLOT MENGIKUTI PRIORITAS SAW: saat mengisi slot setiap hari, dahulukan mata kuliah dengan priorityScore lebih tinggi. Dihitung selama 4 minggu, mata kuliah ber-priorityScore lebih tinggi harus mendapat sesi lebih banyak, dan mata kuliah ber-priorityScore paling rendah mendapat sesi paling sedikit. DILARANG membagi sesi sama rata jika priorityScore-nya berbeda. Setiap mata kuliah tetap mendapat minimal 1 sesi dalam 4 minggu, tetapi TIDAK wajib muncul setiap minggu. Jika sebuah mata kuliah memiliki upcomingEvents, utamakan mata kuliah itu pada slot sebelum tanggal agendanya.\n" +
            "5. SEBARKAN sesi secara merata ke seluruh hari berbeda yang ada di availableSlots (jangan menumpuk di 1-2 hari awal minggu saja), utamakan slot yang period-nya cocok dengan focusPeriods, dan perhatikan activityDensity serta procrastination dalam mengatur kepadatan ritme.\n" +
            "6. Tulis studyMethod dan goal sepenuhnya dalam Bahasa Indonesia yang alami. DILARANG memakai kata bahasa Inggris (seperti review, practice, active recall, study, learn, session, goal, method, and, or, the, with, for). Gunakan padanan Indonesia seperti 'Mengingat Aktif', 'Latihan Soal', 'Tinjau Ulang', 'Membuat Ringkasan'.\n" +
            "7. ATURAN TUJUAN (goal): Buat goal yang bersifat GLOBAL/UMUM, netral, dan aplikatif sesuai metode belajarnya (contoh: 'Mengulang catatan pertemuan terakhir dan merangkum poin intinya' atau 'Mengerjakan latihan soal mandiri untuk menguji pemahaman materi'). DILARANG mengarang topik, bab, atau submateri spesifik dari nama mata kuliah. Hanya boleh menyebut agenda dari upcomingEvents jika tanggal sesi (date pada slotId) berada pada atau sebelum tanggal agenda tersebut (date <= event.date); jika agenda sudah lewat untuk tanggal sesi itu, JANGAN disebut.\n" +
            "8. Jika ada adaptationNote, ikuti isinya: mata kuliah yang ingin lebih diperhatikan harus mendapat sesi lebih banyak daripada porsi biasanya, diambil dari mata kuliah ber-priorityScore rendah. Jumlah sesi per minggu tetap tidak boleh melebihi maxSessionsPerWeek.",
        },
        {
          role: "user",
          content: JSON.stringify(safeInput),
        },
      ],
      temperature: 0.2,
      max_completion_tokens: Math.min(
        16000,
        Math.max(4000, safeInput.constraints.maxSessionsPerWeek * 4 * 220),
      ),
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "schedule_study_plan",
          strict: true,
          schema: RESPONSE_SCHEMA,
        },
      },
    };

    if (isReasoningModel) {
      requestPayload.reasoning_effort = getReasoningEffort();
      requestPayload.reasoning_format = "hidden";
    }

    const response = (await this.client.chat.completions.create(
      requestPayload as unknown as Parameters<typeof this.client.chat.completions.create>[0],
    )) as { choices?: Array<{ message?: { content?: string | null } }> };

    const content = response.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new Error("Respons Groq tidak berisi JSON terstruktur.");
    }

    return llmScheduleResultSchema.parse(JSON.parse(content));
  }
}