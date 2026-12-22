export type Question = {
  id: string | number;
  question: string;
  options: Record<string, string>;
  correct_answer: string | number;
  answer_text?: string;
  category: string;
};
export type Test = {
  id?: string;
  name: string;
  exam?: string;
  date?: string;
  attemptGroupId?: string;
  attemptNumber?: number;
  questions: Question[];
  answers?: Record<string, string>;
  finishedAt?: string;
};
export type CategoryResult = {
  category: string;
  total: number;
  correct: number;
  incorrect: number;
  skipped: number;
  marks: number;
  accuracy: number;
};

export function normalizeTest(input: any): Test {
  if (!input || typeof input !== "object" || !Array.isArray(input.questions) || !input.questions.length)
    throw new Error("JSON must contain a non-empty questions array.");
  const questions = input.questions.map((q: any, i: number) => {
    if (!q || typeof q.question !== "string" || !q.question.trim())
      throw new Error("Question " + (i + 1) + " needs question text.");
    const options = Array.isArray(q.options)
      ? Object.fromEntries(q.options.map((v: unknown, n: number) => [String.fromCharCode(65 + n), String(v)]))
      : q.options;
    if (
      !options ||
      typeof options !== "object" ||
      Object.keys(options).length < 2 ||
      Object.values(options).some((v) => typeof v !== "string")
    )
      throw new Error("Question " + (i + 1) + " needs at least two text options.");
    const answer = q.correct_answer ?? q.correctAnswer ?? q.answer;
    if (
      answer === undefined ||
      !Object.keys(options).some((key) => key.toLowerCase() === String(answer).toLowerCase())
    )
      throw new Error("Question " + (i + 1) + " needs a correct_answer matching one of its option keys.");
    return {
      id: q.id ?? i + 1,
      question: q.question.trim(),
      options,
      correct_answer: String(answer),
      answer_text: typeof q.answer_text === "string" ? q.answer_text : undefined,
      category: typeof q.category === "string" && q.category.trim() ? q.category.trim() : "General Studies",
    };
  });
  return {
    name: String(input.exam || input.name || input.section || "GS Practice Test"),
    exam: input.exam,
    date: input.date,
    questions,
  };
}

export function statusOf(q: Question, answers?: Record<string, string>) {
  const a = answers?.[String(q.id)];
  if (!a) return "skipped";
  return a.toLowerCase() === String(q.correct_answer).toLowerCase() ? "correct" : "incorrect";
}

export function calculate(test: Test): CategoryResult[] {
  const stats = new Map<string, CategoryResult>();
  test.questions.forEach((q) => {
    const category = q.category || "General Studies";
    const row = stats.get(category) ?? {
      category, total: 0, correct: 0, incorrect: 0, skipped: 0, marks: 0, accuracy: 0,
    };
    const status = statusOf(q, test.answers);
    row.total++;
    row[status]++;
    if (status === "correct") row.marks++;
    if (status === "incorrect") row.marks -= 1 / 3;
    stats.set(category, row);
  });
  return [...stats.values()]
    .map((row) => ({
      ...row,
      accuracy: accuracyOf(row.correct, row.incorrect),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || a.category.localeCompare(b.category));
}

export function accuracyOf(correct: number, incorrect: number) {
  return correct + incorrect ? Math.round((correct / (correct + incorrect)) * 100) : 0;
}

export function score(test: Test) {
  return calculate(test).reduce((sum, row) => sum + row.marks, 0);
}

export function groupId(test: Test) {
  return test.attemptGroupId || test.id || test.name + "-" + (test.date || "");
}

export function sortAttempts(items: Test[]) {
  return [...items].sort(
    (a, b) =>
      (a.attemptNumber ?? 0) - (b.attemptNumber ?? 0) ||
      String(a.finishedAt).localeCompare(String(b.finishedAt)),
  );
}