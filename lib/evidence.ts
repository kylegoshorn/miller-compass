export type Evidence = {
  student: string;
  at: string;
  attempt: string;
  session: string;
  version: string;
  title: string;
  lesson: string;
  standard: string;
  unit: string;
  prompt: string;
  rubric?: string;
  index: number;
  ordinal: number;
  presence: "present" | "absent" | "unknown";
  correct: boolean | null;
  skipped: boolean;
};
export type EvidenceSet = {
  header: { class_name: string; year: string; teacher: string };
  rows: Evidence[];
  students: { id: string; name: string }[];
  notes: {
    id: string;
    name: string;
    note: string;
    created_at: string;
    student_ids: string[];
  }[];
  templates: { id: string; name: string; settings: Record<string, boolean> }[];
};
export function percent(n: number, d: number) {
  return d ? Math.round((1000 * n) / d) / 10 : null;
}
export function recommendation(
  correct: number,
  responses: number,
  low = 70,
  high = 85,
) {
  if (!responses) return null;
  const fraction = correct * 100;
  return fraction < responses * low
    ? "Reteach"
    : fraction < responses * high
      ? "Quick Check"
      : "Move On";
}
export function summary(rows: Evidence[]) {
  const live = rows.filter((r) => !r.skipped);
  const responses = live.filter((r) => r.correct !== null).length;
  const correct = live.filter((r) => r.correct === true).length;
  const present = live.filter((r) => r.presence === "present").length;
  return {
    responses,
    correct,
    present,
    accuracy: percent(correct, responses),
    participation: percent(responses, present),
    unanswered: live.filter(
      (r) => r.presence === "present" && r.correct === null,
    ).length,
    absences: live.filter((r) => r.presence === "absent").length,
    skipped: rows.length - live.length,
    sessions: new Set(
      live.filter((r) => r.correct !== null).map((r) => r.session),
    ).size,
  };
}
export function evidenceStatus(r: Evidence) {
  if (r.skipped) return "Skipped";
  if (r.correct !== null) return r.correct ? "Correct" : "Incorrect";
  if (r.presence === "absent") return "Absent";
  return r.presence === "present" ? "Unanswered" : "Attendance unconfirmed";
}
export function cellCsv(v: unknown) {
  let text = String(v ?? "");
  if (/^\s*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function compareMatched(
  rows: Evidence[],
  before: string,
  after: string,
) {
  const b = rows.filter((r) => r.session === before || r.version === before),
    a = rows.filter((r) => r.session === after || r.version === after);
  const key = (r: Evidence) => r.student + "|" + r.index;
  function firstScored(attempts: Evidence[]) {
    const first = new Map<string, Evidence>();
    for (const row of attempts) {
      if (row.skipped || row.correct === null) continue;
      const id = key(row);
      const previous = first.get(id);
      if (!previous || row.ordinal < previous.ordinal) first.set(id, row);
    }
    return first;
  }
  const later = firstScored(a);
  const pairs = [...firstScored(b).values()].filter((row) =>
    later.has(key(row)),
  );
  return {
    before: summary(pairs),
    after: summary(pairs.map((r) => later.get(key(r))!)),
    students: new Set(pairs.map((r) => r.student)).size,
  };
}
