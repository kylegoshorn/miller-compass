"use client";
import { useEffect, useState } from "react";
import {
  Check,
  ArrowRight,
  Monitor,
  UsersRound,
  Radio,
  BookOpenCheck,
  CheckCircle2,
} from "lucide-react";
import { Top, Back } from "./brand";
import { Results } from "./live-parts";
import { QuestionCountdown } from "./question-countdown";
import {
  sampleDraft,
  type Result,
  type Question,
  numberOrDash,
} from "@/lib/model";
import { demoRoster } from "@/lib/demo-data";
import { getExampleDraft } from "@/lib/demo-workspace";
import {
  scoreAnswers,
  scenarioAnswers,
  scenarios,
  isCorrect,
  type Scenario,
} from "@/lib/classroom-scoring";
import type { Draft } from "@/lib/model";
const roster = demoRoster(0).map((v) => v.name);
const present = 22;
type Phase = "lobby" | "question" | "results" | "review";
type Role = "Teacher" | "Student" | "Projector";
type Saved = { index: number; result: Result; rows: number[][]; q: Question };
export function Demo() {
  const [assessment, setAssessment] = useState<Draft>(sampleDraft),
    [scenario, chooseScenario] = useState<Scenario>("Moderate understanding"),
    [arrivals, setArrivals] = useState(0);
  const [phase, setPhase] = useState<Phase>("lobby"),
    [role, setRole] = useState<Role>("Teacher"),
    [approved, setApproved] = useState(false),
    [idx, setIndex] = useState(0),
    [end, setEnd] = useState(0),
    [now, setNow] = useState(0),
    [paused, setPaused] = useState<number | null>(null),
    [picks, choose] = useState<number[]>([]),
    [submitted, submit] = useState<number[] | null>(null),
    [count, setCount] = useState(0),
    [released, release] = useState(false),
    [history, save] = useState<Saved[]>([]),
    [savedRoster, setSavedRoster] = useState(false);
  const q =
    assessment.questions[scenario === scenarios[4] && idx === 1 ? 0 : idx];
  const base = scenarioAnswers(scenario, q, idx, present);
  function start(index: number) {
    const t = Date.now();
    setIndex(index);
    setEnd(t + assessment.questions[index].seconds * 1000);
    setNow(t);
    setPaused(null);
    setCount(0);
    choose([]);
    submit(null);
    release(false);
    setPhase("question");
  }
  useEffect(() => {
    const a = new URLSearchParams(location.search).get("assessment");
    if (a) {
      const d = getExampleDraft(a);
      if (d?.questions.length) setAssessment(d);
    }
    const t = setTimeout(() => location.replace("/demo"), 45 * 60000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (phase !== "lobby" || arrivals >= present) return;
    const t = setTimeout(
      () => setArrivals((v) => Math.min(present, v + 3)),
      250,
    );
    return () => clearTimeout(t);
  }, [phase, arrivals]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("view") === "student") {
      setApproved(true);
      start(0);
      setRole("Student");
    }
  }, []);
  useEffect(() => {
    if (phase !== "question" || paused !== null) return;
    const t = setInterval(() => {
      const stamp = Date.now();
      setNow(stamp);
      if (stamp >= end) setPhase("results");
    }, 200);
    return () => clearInterval(t);
  }, [end, phase, paused]);
  useEffect(() => {
    if (phase !== "question" || paused !== null || count >= base.length) return;
    const t = setTimeout(
      () => setCount((v) => Math.min(base.length, v + 1)),
      190,
    );
    return () => clearTimeout(t);
  }, [phase, paused, count, base.length, idx]);
  const rows = submitted
      ? [...base.slice(0, Math.min(count, base.length - 1)), submitted]
      : base.slice(0, count),
    result = scoreAnswers(q, rows, present);
  function finishQuestion() {
    setPhase("results");
  }
  function next() {
    save((prev) => [...prev, { index: idx, result, rows, q }]);
    if (idx === assessment.questions.length - 1) {
      setPhase("review");
      setRole("Teacher");
      setSavedRoster(true);
    } else start(idx + 1);
  }
  const label =
    phase === "lobby"
      ? "Registration lobby"
      : phase === "review"
        ? "Completed session"
        : "Question " + (idx + 1) + " of " + assessment.questions.length;
  return (
    <>
      <Top demo />
      <main id="main" className="widepage stack">
        <div>
          <Back href="/demo" label="Example workspace" />
          <div className="kicker">Simulated Classroom · Fictional data</div>
          <h1 className="sectionspace">{assessment.title}</h1>
          <p className="muted">
            Seventh-grade mathematics · 24 fictional students
          </p>
        </div>
        {phase === "lobby" && (
          <label className="panel field">
            Classroom scenario
            <select
              value={scenario}
              onChange={(e) => chooseScenario(e.target.value as Scenario)}
            >
              {scenarios.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        {phase !== "review" && (
          <div className="tabs roleTabs" aria-label="Practice views">
            {(["Teacher", "Student", "Projector"] as Role[]).map((v, i) => {
              const Icon = [UsersRound, BookOpenCheck, Monitor][i];
              return (
                <button
                  key={v}
                  className={
                    "button small " + (role === v ? "gold" : "outline")
                  }
                  aria-pressed={role === v}
                  onClick={() => setRole(v)}
                >
                  <Icon size={16} />
                  {v} view
                </button>
              );
            })}
          </div>
        )}
        <div
          className={
            role === "Student" && phase === "question"
              ? "between studentQuestionHeader"
              : "between"
          }
        >
          <span className="kicker">{label}</span>
          {(phase === "question" || phase === "results") && (
            <QuestionCountdown
              remainingMs={paused ?? end - now}
              paused={paused !== null}
              closed={phase === "results"}
              projector={role === "Projector"}
            />
          )}
        </div>
        {phase === "lobby" && (
          <section className="panel stack">
            {role === "Teacher" ? (
              <>
                <div className="between">
                  <h2>
                    {savedRoster
                      ? "Returning class"
                      : "Approve the class roster"}
                  </h2>
                  <span className="status">
                    {approved ? present : 0} joined · 1 absent
                  </span>
                </div>
                <p className="muted">
                  {savedRoster
                    ? "These students can choose their existing names in this new session."
                    : "Compare the waiting names with the class, then approve them together."}
                </p>
                <div className="demoRoster">
                  {roster.map((n, i) => (
                    <div key={n}>
                      <span>{n}</span>
                      <span
                        className={
                          "status " +
                          (i === 23
                            ? ""
                            : i < present && approved
                              ? "joined"
                              : "wait")
                        }
                      >
                        {i === 23
                          ? "− Absent"
                          : i >= arrivals
                            ? "○ Not joined"
                            : approved
                              ? "✓ Joined"
                              : "Awaiting approval"}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  {approved ? (
                    <button className="button gold" onClick={() => start(0)}>
                      <Radio size={16} /> Launch first question
                    </button>
                  ) : (
                    <button
                      className="button gold"
                      disabled={arrivals !== present}
                      onClick={() => setApproved(true)}
                    >
                      <Check size={16} />{" "}
                      {savedRoster
                        ? "Confirm returning students"
                        : "Approve all " + arrivals}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h2>
                  {role === "Student"
                    ? "Waiting for your teacher."
                    : "The class is joining."}
                </h2>
                <p>
                  {approved
                    ? "The sample class is ready."
                    : "The teacher is checking the fictional roster."}
                </p>
                <div>
                  <button
                    className="button outline"
                    onClick={() => setRole("Teacher")}
                  >
                    Open teacher controls
                  </button>
                </div>
              </>
            )}
          </section>
        )}
        {(phase === "question" || phase === "results") && (
          <section
            className={
              "panel stack " + (role === "Projector" ? "demoProjector" : "")
            }
          >
            <h2>{q.prompt}</h2>
            {role === "Student" && phase === "question" ? (
              <>
                <p className="muted">
                  {q.kind === "multi"
                    ? "Select every correct answer."
                    : "Choose one answer as a fictional student."}
                </p>
                {q.options.map((o, i) => (
                  <button
                    key={o.text}
                    className="answerpick"
                    disabled={submitted !== null || paused !== null}
                    aria-pressed={picks.includes(i)}
                    onClick={() =>
                      choose(
                        q.kind === "multi"
                          ? picks.includes(i)
                            ? picks.filter((v) => v !== i)
                            : [...picks, i]
                          : [i],
                      )
                    }
                  >
                    <span className="letter">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {o.text}
                  </button>
                ))}
                {submitted ? (
                  <span className="notice inline">
                    <CheckCircle2 size={17} /> Answer submitted
                  </span>
                ) : (
                  <button
                    className="button gold"
                    disabled={!picks.length || paused !== null}
                    onClick={() => {
                      if (Date.now() < end) submit(picks);
                    }}
                  >
                    Submit sample answer
                  </button>
                )}
              </>
            ) : phase === "results" && (role === "Teacher" || released) ? (
              <Results
                r={
                  role === "Teacher"
                    ? result
                    : { ...result, recommendation: null, accuracy: null }
                }
                privateView={role === "Teacher"}
              />
            ) : (
              <>
                <div className="grid2">
                  {q.options.map((o, i) => (
                    <div className="answerpick" key={o.text}>
                      <span className="letter">
                        {String.fromCharCode(65 + i)}
                      </span>
                      {o.text}
                    </div>
                  ))}
                </div>
                {phase === "results" && (
                  <p className="muted">
                    Waiting for the teacher to release results.
                  </p>
                )}
              </>
            )}
            {(role !== "Student" || phase === "question") && (
              <p className="smallmuted">
                {rows.length} of {present} responses · Timed classroom
                simulation
              </p>
            )}
            {role === "Teacher" && (
              <div className="actions">
                {phase === "question" ? (
                  <>
                    <button className="button gold" onClick={finishQuestion}>
                      Close question
                    </button>
                    <button
                      className="chipbtn"
                      onClick={() => {
                        const t = Date.now();
                        if (paused === null) setPaused(Math.max(0, end - t));
                        else {
                          setNow(t);
                          setEnd(t + paused);
                          setPaused(null);
                        }
                      }}
                    >
                      {paused === null ? "Pause timer" : "Resume timer"}
                    </button>
                    <button
                      className="chipbtn"
                      onClick={() => {
                        if (paused !== null) setPaused(paused + 15000);
                        else setEnd(end + 15000);
                      }}
                    >
                      Add 15 seconds
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="button outline"
                      disabled={released}
                      onClick={() => release(true)}
                    >
                      {released ? "Results released" : "Release class results"}
                    </button>
                    <button className="button gold" onClick={next}>
                      {idx === assessment.questions.length - 1
                        ? "Finish session"
                        : "Next question"}{" "}
                      <ArrowRight size={15} />
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        )}
        {phase === "review" && (
          <section className="panel stack">
            <h2>Session review</h2>
            {history.map((v) => (
              <div key={v.index} className="rowitem">
                <div>
                  <b>{v.q.prompt}</b>
                  <small>
                    {v.result.responses} of {present} responded ·{" "}
                    {numberOrDash(v.result.participation)} participation
                  </small>
                </div>
                <span>
                  {v.result.recommendation || "Insufficient evidence"} ·{" "}
                  {numberOrDash(v.result.accuracy)} correct
                </span>
              </div>
            ))}
            <details>
              <summary>Individual session analysis</summary>
              {roster.map((name, i) => {
                const attempts = history.filter((h) => h.rows[i]);
                const hits = attempts.filter((h) =>
                  isCorrect(h.q, h.rows[i]),
                ).length;
                return (
                  <div className="rowitem" key={name}>
                    <b>{name}</b>
                    <span>
                      {i === 23
                        ? "Absent"
                        : i === 22
                          ? "Not joined"
                          : hits +
                            "/" +
                            attempts.length +
                            " correct · " +
                            attempts.length +
                            "/" +
                            history.length +
                            " responses"}
                    </span>
                  </div>
                );
              })}
            </details>
            <div>
              <button
                className="button gold"
                onClick={() => {
                  setApproved(false);
                  setArrivals(0);
                  setIndex(0);
                  save([]);
                  setPhase("lobby");
                }}
              >
                Open a second practice lobby
              </button>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
