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
        required: ["slotId", "courseId", "studyMethod", "goal", "explanation"],
        properties: {
          slotId: { type: "string" },
          courseId: { type: "string" },
          studyMethod: { type: "string" },
          goal: { type: "string" },
          explanation: { type: "string" },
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
            "3. Patuhi batas maksimal sesi per minggu (maxSessionsPerWeek) dan batas menit harian (dailyMaximumMinutes).\n" +
            "4. Pastikan setiap mata kuliah tetap kebagian jadwal yang adil tiap minggu, namun beri porsi lebih pada mata kuliah dengan priorityScore tinggi atau yang memiliki upcomingEvents terdekat.\n" +
            "5. Utamakan slot yang period-nya sesuai dengan focusPeriods mahasiswa.\n" +
            "6. Tulis studyMethod, goal, dan explanation sepenuhnya dalam Bahasa Indonesia yang alami. DILARANG memakai kata bahasa Inggris (seperti review, practice, active recall, study, learn, session, goal, method, and, or, the, with, for). Gunakan padanan Indonesia seperti 'Mengingat Aktif', 'Latihan Soal', 'Tinjau Ulang', 'Membuat Ringkasan'.",
        },
        {
          role: "user",
          content: JSON.stringify(safeInput),
        },
      ],
      temperature: 0.2,
      max_completion_tokens: Math.min(
        12000,
        Math.max(2500, safeInput.constraints.maxSessionsPerWeek * 4 * 220),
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