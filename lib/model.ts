export type Question = {
  kind: "choice" | "boolean" | "multi";
  prompt: string;
  options: { text: string; misconception?: string }[];
  correct: number[];
  seconds: number;
  explanation: string;
  shuffle: boolean;
};
export type Draft = {
  subject?: string;
  grade?: string;
  tags?: string;
  unit?: string;
  title: string;
  lesson: string;
  objective: string;
  standard: string;
  notes: string;
  seconds: number;
  lower: number | null;
  upper: number | null;
  questions: Question[];
};
export type Teacher = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  department: string;
  grades: string;
  status: string;
  is_admin: boolean;
  profile_complete: boolean;
  lower_bound: number;
  upper_bound: number;
};
export type Year = { id: string; name: string; archived: boolean };
export type Period = {
  id: string;
  year_id: string;
  name: string;
  subject: string;
  grades: string;
  expected: number | null;
  size: number;
  position: number;
  archived: boolean;
};
export type Assessment = {
  id: string;
  title: string;
  lesson: string;
  count: number;
  version: string | null;
  revision: number | null;
  updated_at: string;
};
export type Session = {
  id: string;
  title: string;
  class_id: string;
  class_name: string;
  started: string;
  ended: string | null;
  expires: string;
  answers: number;
  correct: number;
};
export type Dashboard = {
  me: Teacher;
  years: Year[];
  classes: Period[];
  assessments: Assessment[];
  sessions: Session[];
};
export type Distribution = {
  id: number;
  text: string;
  count: number;
  correct: boolean;
  misconception?: string;
};
export type Result = {
  present: number;
  responses: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracy: number | null;
  participation: number | null;
  incorrect_pct: number | null;
  low_participation: boolean;
  recommendation: string | null;
  override: string | null;
  distribution: Distribution[];
  most_missed: string[];
  explanation: string;
};
export type Member = {
  id: string;
  name: string;
  state: string;
  duplicate: boolean;
  responded: boolean;
  choices: number[] | null;
  correct: boolean | null;
};
export type History = {
  ordinal: number;
  index: number;
  prompt: string;
  skipped: boolean;
  result: Result;
  students: {
    id: string;
    name: string;
    status: string;
    choices: number[] | null;
  }[];
};
export type Room = {
  title: string;
  code: string;
  locked: boolean;
  ended: boolean;
  server_now: string;
  signal: string;
  total: number;
  attempt?: string;
  ordinal?: number;
  index?: number;
  closed?: boolean;
  deadline?: string;
  pause_ms?: number | null;
  released?: boolean;
  skipped?: boolean;
  question?: {
    prompt: string;
    kind: string;
    options: { id: number; text: string }[];
  };
  responses: number;
  present: number;
  result?: Result;
  members: Member[];
  pending: { id: string; name: string }[];
  projector: string;
  class_name: string;
  expected?: number;
  show_action: boolean;
  seat_state?: string;
  name?: string;
  submitted?: boolean;
  own_choices?: number[];
  history?: History[];
};
export const emptyQuestion = (seconds = 30): Question => ({
  kind: "choice",
  prompt: "",
  options: [{ text: "" }, { text: "" }, { text: "" }, { text: "" }],
  correct: [],
  seconds,
  explanation: "",
  shuffle: false,
});
export const emptyDraft = (): Draft => ({
  title: "",
  lesson: "",
  objective: "",
  standard: "",
  notes: "",
  seconds: 30,
  lower: null,
  upper: null,
  questions: [emptyQuestion()],
});
function example(
  prompt: string,
  choices: string[],
  correct: number[],
  kind: Question["kind"] = "choice",
  seconds = 30,
): Question {
  return {
    kind,
    prompt,
    options: choices.map((text) => ({ text })),
    correct,
    seconds,
    explanation: "",
    shuffle: false,
  };
}
export function sampleDraft(): Draft {
  const a = emptyDraft();
  const questions = [
    example(
      "Which expression is equivalent to 3(x + 4)?",
      ["3x + 4", "3x + 12", "x + 12", "7x"],
      [1],
    ),
    example(
      "The expressions 2(y + 5) and 2y + 10 are equivalent.",
      ["True", "False"],
      [0],
      "boolean",
      20,
    ),
    example(
      "Select every expression equivalent to 4(x + 2).",
      ["4x + 8", "4x + 2", "2(2x + 4)", "6x"],
      [0, 2],
      "multi",
      45,
    ),
    example(
      "Which expression is equivalent to 5(a − 2)?",
      ["5a − 2", "5a − 10", "3a", "a − 10"],
      [1],
    ),
    example(
      "A box holds n pencils and 3 erasers. Which expression gives the total items in 6 identical boxes?",
      ["6n + 3", "9n", "6n + 18", "n + 18"],
      [2],
      "choice",
      45,
    ),
  ];
  questions[0].options[0].misconception =
    "The coefficient was applied to the first term only.";
  questions[0].explanation = "Multiply both terms inside the parentheses by 3.";
  return {
    ...a,
    title: "The distributive property",
    lesson: "Equivalent expressions",
    objective: "Distribute a factor to every term inside parentheses.",
    questions,
  };
}
export const numberOrDash = (value: number | null | undefined) =>
  value == null ? "—" : value + "%";
export const formatDate = (s: string) =>
  new Date(s).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
