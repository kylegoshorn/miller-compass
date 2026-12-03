"use client";
import { LearningTrends } from "./learning-trends";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/client";
import { formatDate, numberOrDash, type Dashboard } from "@/lib/model";
import {
  evidenceStatus,
  recommendation,
  summary,
  type Evidence,
  type EvidenceSet,
} from "@/lib/evidence";
export function Insights({
  mode,
  data,
  demo = false,
}: {
  mode: string;
  data: Dashboard;
  demo?: boolean;
}) {
  const [cid, setClass] = useState(
      (typeof window !== "undefined"
        ? data.classes.find(
            (c) => c.id === new URLSearchParams(location.search).get("class"),
          )?.id
        : null) ||
        data.classes.find((c) => !c.archived)?.id ||
        data.classes[0]?.id ||
        "",
    ),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [group, setGroup] = useState<"lesson" | "title" | "standard" | "unit">(
      "lesson",
    ),
    [filter, setFilter] = useState(""),
    [order, sort] = useState("name"),
    [d, set] = useState<EvidenceSet | null>(null),
    [error, setError] = useState(""),
    [cell, setCell] = useState<{
      name: string;
      label: string;
      rows: Evidence[];
    } | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [rev, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    set(null);
    setCell(null);
    setSelected([]);
    setError("");
    if (cid)
      api<EvidenceSet>("insights", { op: "summary", class_id: cid, from, to })
        .then((r) => {
          if (active) set(r);
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    return () => {
      active = false;
    };
  }, [cid, from, to, rev]);
  useEffect(() => {
    setCell(null);
    setFilter("");
  }, [group, mode]);
  const col = (r: Evidence) => r[group] || "Unclassified";
  const columns = Array.from(new Set(d?.rows.map(col) || []));
  const visible = d?.rows.filter((r) => !filter || col(r) === filter) || [];
  const students =
    d?.students.map((s) => ({
      ...s,
      detail: summary(visible.filter((r) => r.student === s.id)),
    })) || [];
  if (order === "performance")
    students.sort(
      (a, b) => (a.detail.accuracy ?? 101) - (b.detail.accuracy ?? 101),
    );
  const support = students.filter(
    (s) =>
      s.detail.responses >= 3 &&
      recommendation(
        s.detail.correct,
        s.detail.responses,
        data.me.lower_bound,
        data.me.upper_bound,
      ) === "Reteach",
  );
  return (
    <div className="stack">
      {!cid ? (
        <p className="panel">Create a class to view its assessment evidence.</p>
      ) : (
        <>
          <section className="panel fields">
            <div className="grid3">
              <label>
                Class and school year
                <select value={cid} onChange={(e) => setClass(e.target.value)}>
                  {data.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ·{" "}
                      {data.years.find((y) => y.id === c.year_id)?.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                From
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
            </div>
            {mode !== "Parent Reports" && (
              <div className="grid3">
                <label>
                  Group by
                  <select
                    value={group}
                    onChange={(e) => setGroup(e.target.value as typeof group)}
                  >
                    <option value="lesson">Lesson</option>
                    <option value="unit">Unit</option>
                    <option value="standard">Learning standard</option>
                    <option value="title">Assessment</option>
                  </select>
                </label>
                <label>
                  Filter group
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    {columns.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Sort students
                  <select value={order} onChange={(e) => sort(e.target.value)}>
                    <option value="name">Name</option>
                    <option value="performance">Accuracy</option>
                  </select>
                </label>
              </div>
            )}
          </section>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {d && (
            <>
              {mode !== "Parent Reports" && (
                <LearningTrends
                  d={d}
                  data={data}
                  cid={cid}
                  from={from}
                  to={to}
                  mode={mode}
                />
              )}{" "}
              {mode === "Parent Reports" ? (
                <section className="panel">
                  <h3>Individual family reports</h3>
                  <p className="muted">
                    Open one student’s report to choose sections, add comments
                    and print or export it.
                  </p>
                  {!students.length && (
                    <p className="sectionspace">
                      Reports become available after students join this class.
                    </p>
                  )}
                  {students.map((s) => (
                    <div className="rowitem" key={s.id}>
                      <b>{s.name}</b>
                      <Link
                        target="_blank"
                        className="chipbtn"
                        href={
                          (demo ? "/demo/report?" : "/report?") +
                          new URLSearchParams({
                            class_id: cid,
                            student_id: s.id,
                            from,
                            to,
                          })
                        }
                      >
                        Open report ↗
                      </Link>
                    </div>
                  ))}
                </section>
              ) : mode === "Interventions" ? (
                <>
                  <section className="panel">
                    <h3>Possible reteaching group</h3>
                    <p className="muted">
                      Students appear here after at least three scored responses
                      in this selection and accuracy below {data.me.lower_bound}
                      %. Review their evidence before grouping.
                    </p>
                    {support.length ? (
                      support.map((s) => (
                        <p className="rowitem" key={s.id}>
                          <b>{s.name}</b>
                          {s.detail.correct} of {s.detail.responses} correct
                        </p>
                      ))
                    ) : (
                      <p className="sectionspace">
                        No students meet the current rule.
                      </p>
                    )}
                  </section>
                  <form
                    className="panel fields"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      try {
                        await api("insights", {
                          op: "record",
                          class_id: cid,
                          students: selected,
                          ...Object.fromEntries(new FormData(f)),
                        });
                        f.reset();
                        refresh(rev + 1);
                      } catch (e) {
                        setError(message(e));
                      }
                    }}
                  >
                    <h3>Record an instructional decision</h3>
                    <label>
                      Group or activity name
                      <input name="name" required maxLength={120} />
                    </label>
                    <div className="actions">
                      {students.map((s) => (
                        <label className="checklabel" key={s.id}>
                          <input
                            type="checkbox"
                            checked={selected.includes(s.id)}
                            onChange={() =>
                              setSelected(
                                selected.includes(s.id)
                                  ? selected.filter((k) => k !== s.id)
                                  : [...selected, s.id],
                              )
                            }
                          />
                          {s.name}
                        </label>
                      ))}
                    </div>
                    <label>
                      Reteaching plan or progress note
                      <textarea name="note" required maxLength={2000} />
                    </label>
                    <div>
                      <button
                        disabled={!selected.length}
                        className="button gold"
                      >
                        Save intervention
                      </button>
                    </div>
                  </form>
                  {d.notes.map((n) => (
                    <article className="panel" key={n.id}>
                      <h3>{n.name}</h3>
                      <small>
                        {formatDate(n.created_at)} ·{" "}
                        {students
                          .filter((s) => n.student_ids.includes(s.id))
                          .map((s) => s.name)
                          .join(", ")}
                      </small>
                      <p>{n.note}</p>
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <section className="panel">
                    <h3>Classroom understanding</h3>
                    <p className="muted">
                      Each cell shows correct answers out of scored responses.
                      Select a cell to inspect its questions. Fewer than three
                      responses gives limited evidence.
                    </p>
                    {!visible.length ? (
                      <p className="sectionspace">
                        No completed question attempts in this selection.
                      </p>
                    ) : (
                      <div className="scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Student</th>
                              {columns
                                .filter((c) => !filter || c === filter)
                                .map((c) => (
                                  <th key={c}>{c}</th>
                                ))}
                            </tr>
                          </thead>
                          <tbody>
                            {students.map((s) => (
                              <tr key={s.id}>
                                <th scope="row">{s.name}</th>
                                {columns
                                  .filter((c) => !filter || c === filter)
                                  .map((c) => {
                                    const rows = visible.filter(
                                      (r) => r.student === s.id && col(r) === c,
                                    );
                                    const counts = summary(rows);
                                    const act =
                                      counts.responses >= 3
                                        ? recommendation(
                                            counts.correct,
                                            counts.responses,
                                            data.me.lower_bound,
                                            data.me.upper_bound,
                                          )
                                        : null;
                                    const label =
                                      act === "Reteach"
                                        ? "Support"
                                        : act === "Quick Check"
                                          ? "Developing"
                                          : act
                                            ? "Demonstrated"
                                            : counts.responses
                                              ? "Limited evidence"
                                              : "No scored data";
                                    return (
                                      <td key={c}>
                                        <button
                                          className={
                                            "chipbtn " +
                                            (act === "Reteach"
                                              ? "decision-0"
                                              : act === "Quick Check"
                                                ? "decision-1"
                                                : act
                                                  ? "decision-2"
                                                  : "")
                                          }
                                          onClick={() =>
                                            setCell({
                                              name: s.name,
                                              label: c,
                                              rows,
                                            })
                                          }
                                        >
                                          {label} · {counts.correct}/
                                          {counts.responses}
                                        </button>
                                      </td>
                                    );
                                  })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                  {cell && (
                    <section className="panel">
                      <h3>
                        {cell.name} · {cell.label}
                      </h3>
                      {!cell.rows.length && (
                        <p>No assigned evidence for this selection.</p>
                      )}
                      {cell.rows.map((r) => (
                        <div className="rowitem" key={r.attempt}>
                          <div>
                            <b>{r.prompt}</b>
                            <small>
                              {formatDate(r.at)} · Attempt {r.ordinal}
                            </small>
                          </div>
                          <span>{evidenceStatus(r)}</span>
                        </div>
                      ))}
                    </section>
                  )}
                  <section className="panel">
                    <h3>Individual evidence</h3>
                    {students.map((s) => (
                      <div className="rowitem" key={s.id}>
                        <b>{s.name}</b>
                        <span>
                          {numberOrDash(s.detail.accuracy)} accuracy ·{" "}
                          {numberOrDash(s.detail.participation)} participation ·{" "}
                          {s.detail.responses} responses
                        </span>
                      </div>
                    ))}
                  </section>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
