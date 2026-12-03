"use client";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/client";
import { recommendation, percent } from "@/lib/evidence";
import { type Dashboard, type Draft, numberOrDash } from "@/lib/model";
type Totals = {
  questions: {
    index: number;
    teachers: number;
    classes: number;
    answers: number;
    present: number;
    correct: number;
  }[];
  version: number;
};
export function CommonResults({
  shares,
  data,
  demo,
}: {
  shares: { id: string; title: string }[];
  data: Dashboard;
  demo: boolean;
}) {
  const [share, choose] = useState(""),
    [session, select] = useState(""),
    [result, setResult] = useState<Totals | null>(null),
    [material, setMaterial] = useState<Draft | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [rev, setRev] = useState(0);
  useEffect(() => {
    choose(shares[0]?.id || "");
  }, [shares]);
  useEffect(() => {
    let active = true;
    setResult(null);
    setMaterial(null);
    setError("");
    if (share)
      Promise.all([
        api<Totals>("common", { op: "summary", share }),
        api<Draft>("common", { op: "material", share }),
      ])
        .then(([r, m]) => {
          if (active) {
            setResult(r);
            setMaterial(m);
          }
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    return () => {
      active = false;
    };
  }, [share, rev]);
  async function change(op: string) {
    try {
      await api("common", { op, share, session });
      setNotice(
        op === "include"
          ? "Aggregate contribution saved."
          : "Contribution withdrawn.",
      );
      setRev((v) => v + 1);
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <section className="panel fields">
      <h3>Common formative assessment</h3>
      <label>
        Shared assessment version
        <select value={share} onChange={(e) => choose(e.target.value)}>
          {shares.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      {!demo && share && (
        <details>
          <summary>Manage my contribution</summary>
          <label>
            My completed session
            <select value={session} onChange={(e) => select(e.target.value)}>
              <option value="">Choose</option>
              {data.sessions
                .filter((s) => s.ended)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · {s.class_name} · {s.started.slice(0, 10)}
                  </option>
                ))}
            </select>
          </label>
          <div className="actions">
            <button
              className="chipbtn"
              disabled={!session}
              onClick={() => change("include")}
            >
              Authorize aggregate results
            </button>
            <button
              className="plain"
              disabled={!session}
              onClick={() => change("withdraw")}
            >
              Withdraw my contribution
            </button>
          </div>
        </details>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {result && material && (
        <>
          <div>
            <p className="muted">
              Common version {result.version}. Each published row needs at least
              three contributing teachers, ten responses overall and five
              responses per contributing class session.
            </p>
            {!result.questions.length && (
              <p className="sectionspace">
                There is not enough authorized evidence to display an aggregate.
              </p>
            )}
          </div>
          {result.questions.map((r) => (
            <div className="rowitem" key={r.index}>
              <div>
                <b>
                  Q{r.index + 1} · {material.questions[r.index]?.prompt}
                </b>
                <small>
                  {r.teachers} teachers · {r.classes} classes · {r.answers}/
                  {r.present} responses
                </small>
              </div>
              <span>
                {numberOrDash(percent(r.correct, r.answers))} ·{" "}
                {recommendation(r.correct, r.answers)}
              </span>
            </div>
          ))}
          <details>
            <summary>Shared question bank and answer explanations</summary>
            {material.questions.map((q, i) => (
              <div key={i} className="rowitem">
                <div>
                  <b>{q.prompt}</b>
                  <small>
                    {q.correct.map((k) => q.options[k].text).join(", ")}{" "}
                    {q.explanation}
                  </small>
                </div>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
