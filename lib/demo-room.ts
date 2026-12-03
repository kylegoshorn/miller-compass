import { alias } from "./demo-data";
import { sampleDraft, type Result } from "./model";
import { isCorrect, scoreAnswers } from "./classroom-scoring";
const deck = sampleDraft().questions;
export type Seat = {
  alias: number;
  state: "pending" | "joined" | "absent" | "waiting";
  key?: string;
  duplicate?: boolean;
  last?: number;
};
export type Playground = {
  host: string;
  phase: "lobby" | "question" | "closed" | "review";
  round: number;
  index: number;
  deadline: number;
  released: boolean;
  seats: Seat[];
  answers: Record<string, number[]>[];
  attendance: number[][];
  locked: boolean;
};
export function newPlayground(host: string): Playground {
  return {
    host,
    phase: "lobby",
    round: 1,
    index: -1,
    deadline: 0,
    released: false,
    seats: [],
    answers: [],
    attendance: [],
    locked: false,
  };
}
export type DemoSeat = {
  id: number;
  name: string;
  state: string;
  duplicate?: boolean;
  connected?: boolean;
};
export type LiveDemoView = {
  code: string;
  expires: string;
  now: number;
  phase: Playground["phase"];
  index: number;
  round: number;
  deadline: number;
  released: boolean;
  locked: boolean;
  title: string;
  seats?: DemoSeat[];
  aliases?: DemoSeat[];
  self?: DemoSeat;
  submitted: boolean;
  question?: { prompt: string; kind: string; options: string[] };
  responses: number;
  result?: Result;
  review?: {
    name: string;
    correct: number;
    answered: number;
    present: number;
  }[];
};
function visiblePhase(s: Playground, now: number) {
  return s.phase === "question" && now >= s.deadline ? "closed" : s.phase;
}
export function presentDemo(
  s: Playground,
  code: string,
  expires: string,
  now: number,
  host: boolean,
  token: string,
): LiveDemoView {
  const phase = visiblePhase(s, now),
    q = deck[s.index],
    self = s.seats.find((v) => v.key === token),
    answers = s.answers[s.index] || {},
    rows = Object.values(answers);
  const seat = (v: Seat) => ({
    id: v.alias,
    name: alias(0, v.alias),
    state: v.state,
    duplicate: v.duplicate,
    connected: v.state === "joined" && now - (v.last || 0) < 75000,
  });
  const view: LiveDemoView = {
    code,
    expires,
    now,
    phase,
    index: s.index,
    round: s.round,
    deadline: s.deadline,
    released: s.released,
    locked: s.locked,
    title: "The distributive property",
    responses: rows.length,
    submitted: !!self && !!answers[self.alias],
  };
  if (host) view.seats = s.seats.map(seat);
  if (!host && self)
    view.self = {
      id: self.alias,
      name: alias(0, self.alias),
      state: self.state,
    };
  if (!host && !self && phase !== "review" && !s.locked)
    view.aliases = Array.from({ length: 24 }, (_, i) => ({
      id: i,
      name: alias(0, i),
      state: s.seats.some((v) => v.alias === i && v.state !== "pending")
        ? "Returning"
        : "New fictional identity",
    }));
  if (q && (host || self?.state === "joined") && phase !== "review") {
    view.question = {
      prompt: q.prompt,
      kind: q.kind,
      options: q.options.map((o) => o.text),
    };
    if (phase === "closed" && (host || s.released))
      view.result = scoreAnswers(q, rows, (s.attendance[s.index] || []).length);
  }
  if (host && phase === "review")
    view.review = s.seats
      .filter((v) => v.state !== "pending")
      .map((v) => ({
        name: alias(0, v.alias),
        correct: s.answers.filter(
          (r, i) => r[v.alias] && isCorrect(deck[i], r[v.alias]),
        ).length,
        answered: s.answers.filter((r) => r[v.alias]).length,
        present: s.attendance.filter((r) => r.includes(v.alias)).length,
      }));
  return view;
}
export function changeDemo(
  s: Playground,
  action: string,
  p: { id?: number; index?: number; round?: number; picks?: number[] },
  host: boolean,
  token: string,
  now: number,
) {
  const phase = visiblePhase(s, now);
  const self = s.seats.find((v) => v.key === token);
  const target = s.seats.find((v) => v.alias === p.id);
  if (action === "claim") {
    if (phase === "review" || s.locked)
      throw Error("The demonstration lobby is closed.");
    if (p.id == null || !Number.isInteger(p.id) || p.id < 0 || p.id > 23)
      throw Error("Choose a fictional identity.");
    if (self) {
      if (self.alias === p.id) return;
      throw Error("This device already has a fictional identity.");
    }
    if (target?.key) {
      target.duplicate = true;
      return "This name is already in use. Ask the presenter to reset it.";
    }
    if (target?.state === "absent")
      throw Error("Ask the presenter to clear the absence.");
    if (target) {
      target.key = token;
      target.state = "joined";
      target.last = now;
    } else {
      s.seats.push({ alias: p.id, state: "pending", key: token, last: now });
    }
    if (
      target &&
      phase === "question" &&
      !s.attendance[s.index].includes(target.alias)
    )
      s.attendance[s.index].push(target.alias);
    return;
  }
  if (action === "answer") {
    if (
      phase !== "question" ||
      p.index !== s.index ||
      p.round !== s.round ||
      self?.state !== "joined"
    )
      throw Error("This question is unavailable.");
    const q = deck[s.index],
      picks = p.picks;
    if (
      !Array.isArray(picks) ||
      !picks.length ||
      picks.length > q.options.length ||
      (q.kind !== "multi" && picks.length !== 1) ||
      picks.some(
        (v) => !Number.isInteger(v) || v < 0 || v >= q.options.length,
      ) ||
      new Set(picks).size !== picks.length
    )
      throw Error("Choose a valid answer.");
    if (!s.answers[s.index][self.alias])
      s.answers[s.index][self.alias] = [...picks];
    self.last = now;
    return;
  }
  if (action === "heartbeat" && self) {
    self.last = now;
    return;
  }
  if (!host) throw Error("Only the presenter can do that.");
  if (p.round !== s.round || p.index !== s.index)
    throw Error("The question changed. Try again.");
  if (action === "approve") {
    s.seats
      .filter(
        (v) => v.state === "pending" && (p.id == null || p.id === v.alias),
      )
      .forEach((v) => {
        v.state = "joined";
        v.last = now;
        if (phase === "question" && !s.attendance[s.index].includes(v.alias))
          s.attendance[s.index].push(v.alias);
      });
  } else if (action === "reject" && target?.state === "pending") {
    s.seats = s.seats.filter((v) => v !== target);
  } else if (
    (action === "absent" || action === "resetSeat") &&
    target &&
    target.state !== "pending"
  ) {
    delete target.key;
    target.duplicate = false;
    target.state = action === "absent" ? "absent" : "waiting";
  } else if (action === "lock") {
    s.locked = !s.locked;
  } else if (
    action === "next" &&
    (phase === "lobby" || phase === "closed") &&
    s.index + 1 < deck.length
  ) {
    s.index++;
    s.phase = "question";
    s.deadline = now + deck[s.index].seconds * 1000;
    s.released = false;
    s.answers.push({});
    s.attendance.push(
      s.seats.filter((v) => v.state === "joined").map((v) => v.alias),
    );
  } else if (action === "close" && phase === "question") {
    s.phase = "closed";
  } else if (action === "release" && phase === "closed") {
    s.phase = "closed";
    s.released = true;
  } else if (action === "finish" && s.index >= 0) {
    s.phase = "review";
    s.seats.forEach((v) => {
      delete v.key;
      if (v.state === "joined") v.state = "waiting";
    });
  } else throw Error("This control is unavailable.");
}
