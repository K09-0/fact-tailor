const STOP = new Set(
  `the and for with that this from your you are our job will role team work
   и в на с по для или как это при без над под не что все они она оно мы вы
   вам нас его её их был была было были быть нужен нужна нужно который которая
   которое которые этот эта эти этот опыт работы компании должность требования
   обязанности вакансия резюме кандидат будет плюсом человек`.split(/\s+/),
);

export function numberTokens(text: string): Set<string> {
  const found = new Set<string>();
  for (const match of text.matchAll(/\d+(?:[.,]\d+)?%?/g)) {
    found.add(match[0].replace(",", ".").replace(/\s/g, ""));
  }
  return found;
}

export function dropInventedLines(master: string, tailored: string): {
  text: string;
  dropped: string[];
} {
  const allowed = numberTokens(master);
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const line of tailored.split("\n")) {
    const nums = [...numberTokens(line)];
    const novel = nums.filter((n) => !allowed.has(n));
    if (novel.length > 0) dropped.push(line.trim());
    else kept.push(line);
  }
  return { text: kept.join("\n").replace(/\n{3,}/g, "\n\n").trim(), dropped };
}

export function keywordOverlap(job: string, resume: string): {
  matched: string[];
  missing: string[];
  score: number;
} {
  const words = job
    .toLowerCase()
    .split(/[^a-zа-яё0-9+#]/i)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOP.has(w));
  const unique: string[] = [];
  for (const word of words) {
    if (!unique.includes(word) && unique.length < 24) unique.push(word);
  }
  const hay = resume.toLowerCase();
  const matched = unique.filter((w) => hay.includes(w));
  const missing = unique.filter((w) => !hay.includes(w));
  const score = unique.length === 0 ? 0 : Math.round((matched.length / unique.length) * 100);
  return { matched, missing, score };
}
