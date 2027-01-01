import type { PlanningSnapshot, StudySession } from "@/domain/planning";
import {
  findPriorityProblems,
  validateAndBuildSessions,
  type LlmScheduleInput,
  type LlmScheduleResult,
} from "./provider";

const TIME_BUDGET_MS = 55_000;
const FIRST_ATTEMPT_TIMEOUT_MS = 35_000;
const MINIMUM_ATTEMPT_MS = 15_000;
const MAX_ATTEMPTS = 2;

type CallOptions = { correction?: string; timeout: number };

// Lama menunggu yang diminta server saat batas pemakaian tercapai (HTTP 429)
function retryAfterMs(error: unknown) {
  const headers = (error as { headers?: unknown }).headers;
  const seconds = headers instanceof Headers ? Number(headers.get("retry-after")) : 0;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 5_000;
}

/**
 * Meminta jadwal ke LLM paling banyak dua kali. Percobaan kedua dipakai jika jawaban tidak valid,
 * tidak mengikuti urutan prioritas SAW, atau batas pemakaian API sedang penuh sebentar.
 */
export async function requestValidSchedule({
  input,
  snapshot,
  call,
  now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: {
  input: LlmScheduleInput;
  snapshot: PlanningSnapshot;
  call: (options: CallOptions) => Promise<LlmScheduleResult>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<{ ok: true; sessions: StudySession[] } | { ok: false; reason: string }> {
  const deadline = now() + TIME_BUDGET_MS;
  let usable: { sessions: StudySession[]; problemCount: number } | null = null;
  let correction: string | undefined;
  let reason = "LLM belum memberi jawaban.";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const remaining = deadline - now();
    if (remaining < MINIMUM_ATTEMPT_MS) break;

    try {
      const result = await call({
        correction,
        timeout: attempt === 1 ? FIRST_ATTEMPT_TIMEOUT_MS : remaining,
      });
      const validated = validateAndBuildSessions(input, result, snapshot);
      if (validated.ok) {
        const problems = findPriorityProblems(input, validated.sessions);
        if (problems.length === 0) return validated;
        // Masih bisa dipakai jika percobaan lain gagal, pilih yang masalahnya paling sedikit
        if (!usable || problems.length <= usable.problemCount) {
          usable = { sessions: validated.sessions, problemCount: problems.length };
        }
        reason = problems.join(" ");
      } else {
        reason = validated.reason;
      }
      correction = reason;
      console.warn(`[AI Schedule percobaan ${attempt}]:`, reason);
    } catch (error) {
      reason = error instanceof Error ? error.message : "Groq API error";
      const status = (error as { status?: number }).status;
      console.warn(`[AI Schedule percobaan ${attempt}]:`, status ?? "", reason);

      if (status === 429) {
        const wait = retryAfterMs(error);
        if (attempt === MAX_ATTEMPTS || wait + MINIMUM_ATTEMPT_MS > deadline - now()) break;
        await sleep(wait);
      } else if (status !== undefined && status >= 400 && status < 500) {
        break;
      }
    }
  }

  return usable ? { ok: true, sessions: usable.sessions } : { ok: false, reason };
}
