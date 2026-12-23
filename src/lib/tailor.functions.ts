import { createServerFn } from "@tanstack/react-start";
import { dropInventedLines } from "@/lib/fact-lock";

export type TailorPayload = {
  resume: string;
  letter: string;
  changes: { line: string; why: string }[];
  kept: string[];
  refused: string[];
  dropped: string[];
};

function stripFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced?.[1] ?? trimmed).trim();
}

export const tailorResume = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Пустой запрос");
    const { master, job } = input as { master?: unknown; job?: unknown };
    if (typeof master !== "string" || typeof job !== "string") {
      throw new Error("Нужны текст резюме и текст вакансии");
    }
    const resume = master.trim();
    const posting = job.trim();
    if (resume.length < 40 || posting.length < 40) {
      throw new Error("Слишком коротко. Вставьте полное резюме и описание вакансии.");
    }
    if (resume.length > 14000 || posting.length > 10000) {
      throw new Error("Текст слишком длинный. Сократите до пары страниц.");
    }
    return { master: resume, job: posting };
  })
  .handler(async ({ data }): Promise<TailorPayload> => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) throw new Error("ИИ сейчас недоступен. Ключ не подключён.");

    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.2,
        max_tokens: 1600,
        messages: [
          {
            role: "system",
            content:
              "Ты редактор резюме. Отвечай только JSON без markdown. " +
              "Запрещено добавлять навыки, цифры, проценты, должности, компании, даты и достижения, которых нет в исходном резюме. " +
              "Можно только переставить и переформулировать уже существующие факты под язык вакансии. " +
              "Если ключевого слова в опыте нет — внеси его в refused, не в текст.",
          },
          {
            role: "user",
            content: JSON.stringify({
              masterResume: data.master,
              jobDescription: data.job,
              schema: {
                resume: "string, plain text resume",
                letter: "string, cover letter under 140 words, only known facts",
                changes: [{ line: "rewritten line", why: "short reason" }],
                kept: ["keywords from the job that already exist in the resume"],
                refused: ["keywords requested by the job but absent from the resume"],
              },
            }),
          },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      if (detail.includes("spending-limit") || detail.includes("run out of credits")) {
        throw new Error("Кредиты ИИ закончились. Пополнение — в настройках Grok, затем нажмите ещё раз.");
      }
      throw new Error(`Сервис ИИ ответил ${res.status}. Попробуйте ещё раз.`);
    }

    const body = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = body.choices?.[0]?.message?.content ?? "";
    let parsed: Partial<TailorPayload>;
    try {
      parsed = JSON.parse(stripFence(raw)) as Partial<TailorPayload>;
    } catch {
      throw new Error("ИИ вернул неразборный ответ. Нажмите ещё раз.");
    }

    const locked = dropInventedLines(data.master, String(parsed.resume ?? ""));
    const letterLocked = dropInventedLines(data.master, String(parsed.letter ?? ""));

    return {
      resume: locked.text,
      letter: letterLocked.text,
      changes: Array.isArray(parsed.changes)
        ? parsed.changes
            .filter((item) => item && typeof item.line === "string")
            .slice(0, 8)
            .map((item) => ({
              line: item.line.slice(0, 280),
              why: String(item.why ?? "").slice(0, 180),
            }))
        : [],
      kept: Array.isArray(parsed.kept) ? parsed.kept.map(String).slice(0, 12) : [],
      refused: Array.isArray(parsed.refused) ? parsed.refused.map(String).slice(0, 12) : [],
      dropped: [...locked.dropped, ...letterLocked.dropped].slice(0, 8),
    };
  });
