import { useEffect, useMemo, useState } from "react";
import { FileText, ShieldCheck, TriangleAlert } from "lucide-react";
import { keywordOverlap } from "@/lib/fact-lock";
import { tailorResume, type TailorPayload } from "@/lib/tailor.functions";

const MASTER_KEY = "facttailor.master";
const JOB_KEY = "facttailor.job";

const SAMPLE_MASTER = `Алина Сейтжанова
Алматы · alina@example.com

Операционный менеджер, Kaspi Магазин
2023 — сейчас
- Вела 140 заказов в неделю и ответы в чате за 2 часа
- Сократила возвраты с 9% до 6% за счёт чек-листа упаковки
- Собрала таблицу остатков в Google Sheets для двоих сборщиков

Координатор доставки, локальный маркетплейс
2021 — 2023
- Составляла маршруты на 25 точек и закрывала смены без ночных срывов
- Обучила 4 новых курьеров по скрипту первого дня

Навыки: Excel, Google Sheets, переписка с клиентами, учёт остатков, казахский и русский`;

const SAMPLE_JOB = `Операционный менеджер, e-commerce
Нужен человек, который держит заказы, возвраты и остатки.
Обязанности: контроль SLA в чате, снижение возвратов, учёт склада, обучение команды.
Будет плюсом: Google Sheets, Excel, опыт маркетплейса, казахский язык.
Не требуется: SQL, Python, Salesforce.`;

type Tab = "resume" | "letter" | "audit";

export function FactTailor() {
  const [master, setMaster] = useState("");
  const [job, setJob] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TailorPayload | null>(null);
  const [tab, setTab] = useState<Tab>("resume");

  useEffect(() => {
    setMaster(localStorage.getItem(MASTER_KEY) ?? "");
    setJob(localStorage.getItem(JOB_KEY) ?? "");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(MASTER_KEY, master);
  }, [master, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(JOB_KEY, job);
  }, [job, ready]);

  const overlap = useMemo(
    () => keywordOverlap(job, result?.resume || master),
    [job, result, master],
  );

  async function onGenerate() {
    setError("");
    setLoading(true);
    try {
      const next = await tailorResume({ data: { master, job } });
      setResult(next);
      setTab("resume");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не получилось подогнать резюме");
    } finally {
      setLoading(false);
    }
  }

  function loadSample() {
    setMaster(SAMPLE_MASTER);
    setJob(SAMPLE_JOB);
    setResult(null);
    setError("");
  }

  async function copyActive() {
    const text =
      tab === "letter" ? result?.letter : tab === "resume" ? result?.resume : "";
    if (!text) return;
    await navigator.clipboard.writeText(text);
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-accent">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Только ваши факты
          </p>
          <h1 className="font-serif text-4xl leading-none tracking-tight sm:text-5xl">
            FactTailor
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">
            Резюме и короткое письмо под конкретную вакансию. Новые цифры,
            компании и навыки отбрасываются, даже если модель их придумала.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSample}
          className="h-11 rounded-full border border-line bg-card px-4 text-sm font-medium"
        >
          Подставить пример
        </button>
      </header>

      <section className="grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Мастер-резюме</span>
          <textarea
            value={master}
            onChange={(event) => setMaster(event.target.value)}
            className="h-72 w-full resize-y rounded-card border border-line bg-card p-4 text-sm leading-relaxed outline-none focus:border-accent sm:h-80"
            placeholder="Один раз вставьте полное резюме. Оно останется в этом браузере."
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Вакансия</span>
          <textarea
            value={job}
            onChange={(event) => setJob(event.target.value)}
            className="h-72 w-full resize-y rounded-card border border-line bg-card p-4 text-sm leading-relaxed outline-none focus:border-accent sm:h-80"
            placeholder="Вставьте описание должности целиком."
          />
        </label>
      </section>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="h-12 rounded-full bg-accent px-6 text-sm font-semibold text-accent-ink disabled:opacity-60"
        >
          {loading ? "Сверяю факты…" : "Подогнать без выдумок"}
        </button>
        <p className="text-sm text-muted">
          Совпадение слов вакансии с текстом: {overlap.score}%
        </p>
      </div>
      {error ? (
        <p className="mt-4 rounded-card bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <section className="mt-8 rounded-card border border-line bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex gap-1" role="tablist">
              {(
                [
                  ["resume", "Резюме"],
                  ["letter", "Письмо"],
                  ["audit", "Проверка"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={
                    "h-10 rounded-full px-4 text-sm font-medium " +
                    (tab === id ? "bg-ink text-paper" : "text-muted")
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            {tab !== "audit" ? (
              <button
                type="button"
                onClick={copyActive}
                className="h-10 rounded-full border border-line px-4 text-sm font-medium"
              >
                Скопировать
              </button>
            ) : null}
          </div>

          {tab === "resume" ? (
            <pre className="whitespace-pre-wrap p-5 font-sans text-sm leading-relaxed">
              {result.resume || "После проверки не осталось строк. Исходник слишком короткий."}
            </pre>
          ) : null}
          {tab === "letter" ? (
            <pre className="whitespace-pre-wrap p-5 font-sans text-sm leading-relaxed">
              {result.letter || "Письмо не собралось из проверенных фактов."}
            </pre>
          ) : null}
          {tab === "audit" ? (
            <div className="grid gap-6 p-5 sm:grid-cols-2">
              <AuditList title="Уже было в резюме" items={result.kept} />
              <AuditList title="Не добавлено — этого у вас нет" items={result.refused} />
              <AuditList title="Строки с новыми цифрами, выкинуты" items={result.dropped} warn />
              <div>
                <h2 className="mb-2 text-sm font-semibold">Что перефразировано</h2>
                <ul className="space-y-3 text-sm leading-relaxed">
                  {result.changes.length === 0 ? (
                    <li className="text-muted">Модель не отметила отдельные правки.</li>
                  ) : (
                    result.changes.map((change) => (
                      <li key={change.line}>
                        <p>{change.line}</p>
                        <p className="text-muted">{change.why}</p>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          ) : null}
        </section>
      ) : (
        <section className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            ["1", "Один мастер-текст", "Хранится только в этом браузере."],
            ["2", "Вставка вакансии", "Считаем пересечение слов до и после правки."],
            ["3", "Жёсткий фильтр", "Любая новая цифра в строке — строка не попадает в итог."],
          ].map(([n, title, body]) => (
            <article key={n} className="rounded-card border border-line bg-card p-4">
              <FileText className="mb-3 size-4 text-accent" aria-hidden="true" />
              <h2 className="font-serif text-xl">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
            </article>
          ))}
        </section>
      )}

      {overlap.missing.length > 0 && job.trim().length > 40 ? (
        <p className="mt-6 flex items-start gap-2 text-sm leading-relaxed text-muted">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
          В вакансии есть слова, которых нет в текущем тексте: {overlap.missing.slice(0, 8).join(", ")}.
          Их не стоит дописывать, если вы этого не делали.
        </p>
      ) : null}
    </main>
  );
}

function AuditList({
  title,
  items,
  warn = false,
}: {
  title: string;
  items: string[];
  warn?: boolean;
}) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Пусто.</p>
      ) : (
        <ul className={"space-y-2 text-sm " + (warn ? "text-warn" : "")}>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
