"use client";
import { useState } from "react";
import { Copy, ArrowUp, ArrowDown, Plus, Trash2, Check } from "lucide-react";
import { api, message } from "@/lib/client";
import {
  Draft,
  Question,
  emptyQuestion,
  emptyDraft,
  sampleDraft,
} from "@/lib/model";
export function Builder({
  initial,
  id,
  stamp,
  onSaved,
}: {
  initial?: Draft;
  id?: string;
  stamp?: string;
  onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(initial ?? emptyDraft()),
    [active, setActive] = useState(0),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const q = d.questions[active];
  function field<K extends keyof Draft>(k: K, v: Draft[K]) {
    setD((o) => ({ ...o, [k]: v }));
  }
  function question(next: Question) {
    field(
      "questions",
      d.questions.map((v, i) => (i === active ? next : v)),
    );
  }
  function move(delta: number) {
    const arr = [...d.questions];
    [arr[active], arr[active + delta]] = [arr[active + delta], arr[active]];
    field("questions", arr);
    setActive(active + delta);
  }
  function add(copy = false) {
    const arr = [...d.questions];
    arr.splice(
      active + 1,
      0,
      copy ? structuredClone(q) : emptyQuestion(d.seconds),
    );
    field("questions", arr);
    setActive(active + 1);
  }
  async function save(publish: boolean) {
    setErr("");
    setBusy(true);
    try {
      await api("workspace", {
        op: publish ? "publish" : "save",
        draft: d,
        id,
        updated_at: stamp,
      });
      onSaved();
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <div className="panel fields">
        <div className="between">
          <h3>Assessment details</h3>
          {!id && d.title === "" && (
            <button
              className="chipbtn"
              onClick={() => {
                setD(sampleDraft());
                setActive(0);
              }}
            >
              Use the five-question example
            </button>
          )}
        </div>
        <label>
          Assessment title
          <input
            value={d.title}
            onChange={(e) => field("title", e.target.value)}
            placeholder="What will you check?"
            maxLength={140}
          />
        </label>
        <div className="grid2">
          <label>
            Lesson name
            <input
              value={d.lesson}
              onChange={(e) => field("lesson", e.target.value)}
            />
          </label>
          <label>
            Default seconds for new questions
            <input
              type="number"
              min="5"
              max="600"
              value={d.seconds}
              onChange={(e) => field("seconds", Number(e.target.value))}
            />
          </label>
        </div>
        <label>
          Learning objective
          <input
            value={d.objective}
            onChange={(e) => field("objective", e.target.value)}
          />
        </label>
        <details>
          <summary>Standards, teacher notes and thresholds</summary>
          <div className="fields sectionspace">
            {(["subject", "grade", "unit", "tags"] as const).map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <input
                  value={d[k] || ""}
                  onChange={(e) => field(k, e.target.value)}
                />
              </label>
            ))}
            <label>
              Learning standard
              <input
                value={d.standard}
                onChange={(e) => field("standard", e.target.value)}
              />
            </label>
            <label>
              Private teacher notes
              <textarea
                value={d.notes}
                onChange={(e) => field("notes", e.target.value)}
              />
            </label>
            <div className="grid2">
              {(["lower", "upper"] as const).map((k, i) => (
                <label key={k}>
                  {i ? "Move On" : "Quick Check"} starts at (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="Use teacher default"
                    value={d[k] ?? ""}
                    onChange={(e) =>
                      field(
                        k,
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        </details>
      </div>
      <div className="panel fields">
        <div className="between">
          <h3>Questions</h3>
          <div className="actions">
            <button className="chipbtn inline" onClick={() => add()}>
              <Plus size={14} /> Add question
            </button>
            {q && (
              <button className="chipbtn inline" onClick={() => add(true)}>
                <Copy size={14} /> Duplicate
              </button>
            )}
          </div>
        </div>
        <div className="tabs" aria-label="Select question">
          {d.questions.map((_, i) => (
            <button
              key={i}
              className={"chipbtn " + (active === i ? "activeoutline" : "")}
              aria-label={"Edit question " + (i + 1)}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              Q{i + 1}
            </button>
          ))}
        </div>
        {q && (
          <>
            <div className="grid2">
              <label>
                Question type
                <select
                  value={q.kind}
                  onChange={(e) => {
                    const kind = e.target.value as Question["kind"];
                    question({
                      ...q,
                      kind,
                      options:
                        kind === "boolean"
                          ? [{ text: "True" }, { text: "False" }]
                          : q.options,
                      correct: [],
                    });
                  }}
                >
                  <option value="choice">Multiple choice</option>
                  <option value="boolean">True or false</option>
                  <option value="multi">Multiple select</option>
                </select>
              </label>
              <label>
                Question timer (seconds)
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={q.seconds}
                  onChange={(e) =>
                    question({ ...q, seconds: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <label>
              Question {active + 1}
              <textarea
                value={q.prompt}
                onChange={(e) => question({ ...q, prompt: e.target.value })}
              />
            </label>
            <p className="smallmuted">
              Select the correct answer{q.kind === "multi" ? "s" : ""} beside
              the choices.
            </p>
            {q.options.map((opt, i) => (
              <div key={i} className="qchoice">
                <input
                  type={q.kind === "multi" ? "checkbox" : "radio"}
                  name={"key-" + active}
                  checked={q.correct.includes(i)}
                  aria-label={"Correct answer " + (i + 1)}
                  onChange={() =>
                    question({
                      ...q,
                      correct:
                        q.kind === "multi"
                          ? q.correct.includes(i)
                            ? q.correct.filter((v) => v !== i)
                            : [...q.correct, i]
                          : [i],
                    })
                  }
                />
                <input
                  aria-label={"Choice " + (i + 1)}
                  type="text"
                  readOnly={q.kind === "boolean"}
                  value={opt.text}
                  onChange={(e) =>
                    question({
                      ...q,
                      options: q.options.map((v, k) =>
                        k === i ? { ...v, text: e.target.value } : v,
                      ),
                    })
                  }
                />
              </div>
            ))}
            {q.kind !== "boolean" && (
              <div className="actions">
                <button
                  className="plain"
                  disabled={q.options.length >= 8}
                  onClick={() =>
                    question({ ...q, options: [...q.options, { text: "" }] })
                  }
                >
                  Add choice
                </button>
                <button
                  className="plain"
                  disabled={q.options.length <= 2}
                  onClick={() =>
                    question({
                      ...q,
                      options: q.options.slice(0, -1),
                      correct: q.correct.filter(
                        (n) => n < q.options.length - 1,
                      ),
                    })
                  }
                >
                  Remove last choice
                </button>
              </div>
            )}
            <label className="checklabel">
              <input
                type="checkbox"
                checked={q.shuffle}
                onChange={(e) => question({ ...q, shuffle: e.target.checked })}
              />{" "}
              Shuffle choices on student devices
            </label>
            <details>
              <summary>Explanation and misconceptions</summary>
              <div className="fields sectionspace">
                <label>
                  Answer explanation
                  <textarea
                    value={q.explanation}
                    onChange={(e) =>
                      question({ ...q, explanation: e.target.value })
                    }
                  />
                </label>
                {q.options.map(
                  (opt, i) =>
                    !q.correct.includes(i) && (
                      <label key={i}>
                        Misconception for choice {String.fromCharCode(65 + i)}
                        <input
                          value={opt.misconception || ""}
                          onChange={(e) =>
                            question({
                              ...q,
                              options: q.options.map((v, j) =>
                                i === j
                                  ? { ...v, misconception: e.target.value }
                                  : v,
                              ),
                            })
                          }
                        />
                      </label>
                    ),
                )}
              </div>
            </details>
            <div className="actions">
              <button
                className="chipbtn inline"
                disabled={active === 0}
                onClick={() => move(-1)}
              >
                <ArrowUp size={14} /> Earlier
              </button>
              <button
                className="chipbtn inline"
                disabled={active === d.questions.length - 1}
                onClick={() => move(1)}
              >
                <ArrowDown size={14} /> Later
              </button>
              <button
                className="chipbtn inline"
                disabled={d.questions.length <= 1}
                onClick={() => {
                  field(
                    "questions",
                    d.questions.filter((_, i) => i !== active),
                  );
                  setActive(Math.max(0, active - 1));
                }}
              >
                <Trash2 size={14} /> Remove question
              </button>
            </div>
          </>
        )}
      </div>
      {err && (
        <div className="error" role="alert">
          {err}
        </div>
      )}
      <div className="actions">
        <button
          className="button gold"
          disabled={busy}
          onClick={() => save(true)}
        >
          <Check size={16} /> Publish assessment
        </button>
        <button
          className="button outline"
          disabled={busy}
          onClick={() => save(false)}
        >
          Save draft
        </button>
      </div>
    </div>
  );
}
