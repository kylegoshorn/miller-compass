import type { Question, Result } from "./model";
import { percent, recommendation } from "./evidence";
export function isCorrect(q: Question, picks: number[]) {
  return (
    picks.length === q.correct.length &&
    q.correct.every((k) => picks.includes(k))
  );
}
export function scoreAnswers(
  q: Question,
  rows: number[][],
  present: number,
): Result {
  const correct = rows.filter((p) => isCorrect(q, p)).length;
  const distribution = q.options.map((o, i) => ({
    id: i,
    text: o.text,
    count: rows.filter((a) => a.includes(i)).length,
    correct: q.correct.includes(i),
    misconception:
      !q.correct.includes(i) && rows.some((a) => a.includes(i))
        ? o.misconception
        : undefined,
  }));
  const wrong = distribution.filter((v) => !v.correct && v.count);
  const most = Math.max(0, ...wrong.map((v) => v.count));
  return {
    present,
    responses: rows.length,
    correct,
    incorrect: rows.length - correct,
    unanswered: Math.max(0, present - rows.length),
    accuracy: percent(correct, rows.length),
    participation: percent(rows.length, present),
    incorrect_pct: percent(rows.length - correct, rows.length),
    low_participation: rows.length * 100 < 70 * present,
    recommendation: recommendation(correct, rows.length),
    override: null,
    distribution,
    most_missed: wrong.filter((v) => v.count === most).map((v) => v.text),
    explanation: q.explanation,
  };
}
export const scenarios = [
  "High understanding",
  "Moderate understanding",
  "Low understanding",
  "Low participation",
  "Improvement following reteaching",
] as const;
export type Scenario = (typeof scenarios)[number];
export function scenarioAnswers(
  scenario: Scenario,
  q: Question,
  i: number,
  total: number,
) {
  const answered =
    scenario === "Low participation" ? Math.floor(total * 0.4) : total;
  const ratio =
    scenario === scenarios[0]
      ? 0.94
      : scenario === scenarios[1]
        ? 0.77
        : scenario === scenarios[2]
          ? 0.54
          : scenario === scenarios[3]
            ? 0.88
            : i === 0
              ? 0.52
              : 0.91;
  const good = Math.round(answered * ratio);
  const wrong = q.options
    .map((_, k) => k)
    .filter((k) => !q.correct.includes(k));
  return Array.from({ length: answered }, (_, n) =>
    Math.floor(((n + 1) * good) / answered) > Math.floor((n * good) / answered)
      ? [...q.correct]
      : wrong.length
        ? [wrong[n % wrong.length]]
        : [q.correct[0]],
  );
}
