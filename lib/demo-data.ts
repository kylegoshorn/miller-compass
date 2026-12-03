import { sampleDraft, emptyDraft, type Draft, type Question } from "./model";
import { type Evidence, type EvidenceSet } from "./evidence";

export const units = [
  "Integers and Rational Numbers",
  "Expressions and Equations",
  "Ratios and Proportional Relationships",
  "Geometry",
];
const firstNames = [
  "Alex",
  "Blair",
  "Casey",
  "Devon",
  "Emery",
  "Frankie",
  "Jordan",
  "Avery",
  "Cameron",
  "Drew",
  "Finley",
  "Harper",
  "Jules",
  "Kai",
  "Logan",
  "Morgan",
  "Noel",
  "Parker",
  "Quinn",
  "Reese",
  "Rowan",
  "Sage",
  "Tatum",
  "Wren",
];
export const demoPeriods = ["Period 1", "Period 3", "Period 5"];
export const plcTeachers = ["Robin Ellis", "Taylor Bell", "Morgan West"];
export function alias(period: number, i: number) {
  return (
    firstNames[(i + period * 7) % 24] +
    " " +
    String.fromCharCode(65 + ((i * 7 + period * 3) % 26)) +
    "."
  );
}
export const demoRoster = (period: number) =>
  firstNames.map((_, i) => ({
    id: "demo-" + period + "-" + i,
    name: alias(period, i),
  }));

type Item = [string, number | string, ...(number | string)[]];
type Lesson = [string, string, string, (n: number) => Item];
const lessons: Lesson[] = [
  [
    "Opposites on a number line",
    "Aug 14",
    "Identify the opposite of a signed number.",
    (n) => ["What is the opposite of −" + n + "?", n, -n, 0, n + 1],
  ],
  [
    "Ordering rational numbers",
    "Aug 21",
    "Order negative and positive rational numbers.",
    (n) => ["Which value is greatest?", -n / 2, -n, -n - 1, -n * 2],
  ],
  [
    "Adding signed numbers",
    "Aug 28",
    "Add quantities with different signs.",
    (n) => [
      "Starting at −" +
        (n + 3) +
        ", move " +
        (n + 7) +
        " spaces right. Where do you land?",
      4,
      -4,
      2 * n + 10,
      -2 * n - 10,
    ],
  ],
  [
    "Products and quotients",
    "Sep 04",
    "Determine the sign and magnitude of a quotient.",
    (n) => ["What is −" + n * 4 + " divided by −4?", n, -n, n * 4, -n * 4],
  ],
  [
    "Writing expressions",
    "Sep 11",
    "Translate a verbal statement into an expression.",
    (n) => [
      "Which expression means “" + n + " less than twice x”?",
      "2x − " + n,
      "2(x − " + n + ")",
      n + " − 2x",
      "2x + " + n,
    ],
  ],
  [
    "The distributive property",
    "Sep 18",
    "Distribute a factor to every term.",
    (n) => [
      "Which expression is equivalent to " + n + "(x + 3)?",
      n + "x + " + 3 * n,
      n + "x + 3",
      "x + " + 3 * n,
      n + 3 + "x",
    ],
  ],
  [
    "Combining like terms",
    "Sep 25",
    "Combine variable terms and keep constants.",
    (n) => [
      "Simplify " + n + "x + 4 + 3x.",
      n + 3 + "x + 4",
      n + "x + 7",
      n + 7 + "x",
      3 * n + "x + 4",
    ],
  ],
  [
    "Solving equations",
    "Oct 02",
    "Use inverse operations to solve a two-step equation.",
    (n) => ["Solve 2x + 3 = " + (2 * n + 3) + ".", n, n + 3, 2 * n, n - 1],
  ],
  [
    "Ratios in context",
    "Oct 09",
    "Use a ratio to scale a recipe.",
    (n) => [
      "Each batch uses 2 cups of oats and 3 cups of fruit. How many cups of fruit go with " +
        2 * n +
        " cups of oats?",
      3 * n,
      2 * n,
      5 * n,
      3 + n,
    ],
  ],
  [
    "Unit rates",
    "Oct 23",
    "Find a unit rate from two quantities.",
    (n) => [
      "A cyclist travels " +
        n * 3 +
        " miles in 3 hours. What is the speed in miles per hour?",
      n,
      3 * n,
      n + 3,
      9 * n,
    ],
  ],
  [
    "Tables of proportional values",
    "Oct 30",
    "Find the constant of proportionality.",
    (n) => [
      "When x is 2, y is " +
        2 * n +
        ". When x is 3, y is " +
        3 * n +
        ". What is k in y = kx?",
      n,
      3 * n,
      2 * n,
      1 / n,
    ],
  ],
  [
    "Percent change",
    "Nov 06",
    "Calculate an increase relative to the original value.",
    (n) => [
      "A club grows from 100 members to " +
        (100 + 5 * n) +
        ". What is the percent increase?",
      5 * n + "%",
      n + "%",
      100 + 5 * n + "%",
      (5 * n) / 2 + "%",
    ],
  ],
  [
    "Scale drawings",
    "Nov 13",
    "Convert a drawing length to a real distance.",
    (n) => [
      "On a map 1 cm represents 4 m. A line measures " +
        n +
        " cm. What distance does it represent?",
      n * 4 + " m",
      n + " m",
      n / 4 + " m",
      n + 4 + " m",
    ],
  ],
  [
    "Angle relationships",
    "Nov 20",
    "Find the supplement of an angle.",
    (n) => [
      "Two adjacent angles form a straight line. One is " +
        (3 * n + 10) +
        "°. How large is the other?",
      170 - 3 * n + "°",
      80 - 3 * n + "°",
      3 * n + 10 + "°",
      190 + 3 * n + "°",
    ],
  ],
  [
    "Area of a circle",
    "Dec 01",
    "Express the area of a circle in terms of π.",
    (n) => [
      "A circle has radius " + n + ". Which expression gives its area?",
      n * n + "π",
      2 * n + "π",
      n + "π",
      4 * n * n + "π",
    ],
  ],
  [
    "Volume of a prism",
    "Dec 03",
    "Connect volume with base area and height.",
    (n) => [
      "A prism has base area " +
        (n + 2) +
        " cm² and height 3 cm. What is its volume?",
      3 * n + 6 + " cm³",
      n + 5 + " cm³",
      3 * n + 2 + " cm³",
      2 * n + 4 + " cm³",
    ],
  ],
];
const months: Record<string, string> = {
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};
function choice(item: Item, variant: number): Question {
  const [prompt, ...raw] = item;
  const choices = [...new Set(raw.map(String))];
  const correct = choices[0];
  for (let n = 1; choices.length < 4; n++)
    if (!choices.includes(String(n))) choices.push(String(n));
  const shift = variant % 4;
  const options = [...choices.slice(shift), ...choices.slice(0, shift)].map(
    (text) => ({ text }),
  );
  return {
    kind: "choice",
    prompt,
    options,
    correct: [options.findIndex((v) => v.text === correct)],
    seconds: [25, 30, 35, 30, 45][variant % 5],
    explanation: "",
    shuffle: false,
  };
}
export type FixtureAssessment = { id: string; date: string; draft: Draft };
export const assessments: FixtureAssessment[] = lessons.map(
  ([title, date, objective, make], i) => {
    const [month, day] = date.split(" ");
    const unit = units[Math.floor(i / 4)];
    let draft = {
      ...emptyDraft(),
      title,
      lesson: title,
      objective,
      unit,
      standard: [
        "Rational number operations",
        "Equivalent expressions and equations",
        "Proportional reasoning",
        "Geometric measurement",
      ][Math.floor(i / 4)],
      subject: "Mathematics",
      grade: "7",
      questions: Array.from({ length: 5 }, (_, q) =>
        choice(make(q + 5), q + i),
      ),
    };
    if (i === 5)
      draft = {
        ...draft,
        ...sampleDraft(),
        title,
        lesson: title,
        unit,
        standard: "Equivalent expressions and equations",
        grade: "7",
        subject: "Mathematics",
      };
    return { id: "cfu-" + i, date: "2026-" + months[month] + "-" + day, draft };
  },
);
export const beforeId = "cfu-5",
  afterId = "cfu-recheck";
const baseline = assessments[5];
assessments.splice(6, 0, {
  id: afterId,
  date: "2026-09-22",
  draft: { ...baseline.draft, title: "Distributive property · follow-up" },
});
function roll(...parts: number[]) {
  let h = 2166136261;
  for (const part of parts) {
    h = Math.imul(h ^ part, 16777619);
    h ^= h >>> 13;
  }
  return (h >>> 0) % 100;
}
export function fixtureEvidence(period: number): EvidenceSet {
  const students = demoRoster(period),
    rows: Evidence[] = [];
  assessments.forEach((a, lessonIndex) =>
    students.forEach((s, idx) => {
      const missing = roll(period, idx, lessonIndex, 411) < 6;
      const session = "class-" + period + "-" + a.id;
      a.draft.questions.forEach((q, index) => {
        const disrupted = period === 2 && a.id === "cfu-9" && index === 4;
        let probability = idx < 4 ? 49 : idx < 10 ? 69 : idx < 19 ? 81 : 95;
        probability +=
          ([0, 3, -3, 1, -1][period] ?? 0) + Math.floor(lessonIndex / 4);
        if (a.id === beforeId)
          probability -= index === 0 || index === 2 ? 27 : 9;
        if (a.id === afterId) probability += idx < 10 ? 18 : 7;
        const blank =
          roll(17, idx, period, lessonIndex, index) < (idx % 9 === 0 ? 12 : 4);
        // Before and after use the same draw so matched changes reflect the reteaching scenario.
        const scored =
          roll(29, period, idx, a.id === afterId ? 5 : lessonIndex, index) <
          probability;
        rows.push({
          student: s.id,
          at: a.date + "T16:00:00Z",
          attempt: session + "-" + index,
          session,
          version: a.id,
          title: a.draft.title,
          lesson: a.draft.lesson,
          standard: a.draft.standard,
          unit: a.draft.unit || "",
          prompt: q.prompt,
          rubric: JSON.stringify([
            q.prompt,
            q.kind,
            q.correct,
            q.options.map((o) => o.text),
          ]),
          index,
          ordinal: index + 1,
          presence: missing ? "absent" : "present",
          correct: missing || blank || disrupted ? null : scored,
          skipped: disrupted,
        });
      });
    }),
  );
  return {
    students,
    rows,
    header: {
      class_name: demoPeriods[period] || "PLC mathematics",
      year: "2026–2027",
      teacher: plcTeachers[period < 3 ? 0 : period - 2],
    },
    notes: [
      {
        id: "tiles",
        name: "Area models and the distributive property",
        note: "Use algebra tiles to model both terms. Recheck with the same five prompts on September 22.",
        student_ids: students.slice(0, 6).map((s) => s.id),
        created_at: "2026-09-21",
      },
    ],
    templates: [],
  };
}
