"use client";
import { useEffect, useState } from "react";
import { Top } from "./brand";
import { api, message } from "@/lib/client";
import { formatDate, numberOrDash } from "@/lib/model";
import {
  type EvidenceSet,
  summary,
  evidenceStatus,
  cellCsv,
} from "@/lib/evidence";
const baseSections = {
  accuracy: true,
  participation: true,
  lessons: true,
  standards: false,
  comments: true,
};
export function Report({ demo = false }: { demo?: boolean }) {
  const [d, set] = useState<EvidenceSet | null>(null),
    [params, setParams] = useState<Record<string, string>>({}),
    [flags, setFlags] = useState(baseSections),
    [comment, setComment] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    const p = Object.fromEntries(new URLSearchParams(location.search));
    setParams(p);
    (async () => {
      set(
        await api<EvidenceSet>("insights", {
          op: "report",
          class_id: p.class_id,
          student_id: p.student_id,
          from: p.from,
          to: p.to,
        }),
      );
    })().catch((e) => setError(message(e)));
  }, []);
  const counts = summary(d?.rows || []);
  const s = d?.students[0];
  function exportCsv() {
    if (!s || !d) return;
    const rows = [
      ["Student", "Date", "Assessment", "Question", "Evidence"],
      ...d.rows.map((r) => [
        s.name,
        formatDate(r.at),
        r.title,
        r.prompt,
        evidenceStatus(r),
      ]),
    ];
    const blob = new Blob(
      ["\uFEFF" + rows.map((r) => r.map(cellCsv).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Miller-Compass-student-report.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return (
    <>
      <Top workspace demo={demo} />
      <main id="main" className="widepage stack">
        {error && <p className="error">{error}</p>}
        {!d && !error && <p>Preparing individual report…</p>}
        {d && s && (
          <>
            <section className="panel fields noprint">
              <h3>Report options</h3>
              <div className="actions">
                {(Object.keys(flags) as (keyof typeof flags)[]).map((k) => (
                  <label key={k} className="checklabel">
                    <input
                      type="checkbox"
                      checked={flags[k]}
                      onChange={(e) =>
                        setFlags({ ...flags, [k]: e.target.checked })
                      }
                    />
                    {k[0].toUpperCase() + k.slice(1)}
                  </label>
                ))}
              </div>
              {flags.comments && (
                <label>
                  Teacher comments
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>
              )}
              <div className="actions">
                <button className="button gold" onClick={() => window.print()}>
                  Print or save PDF
                </button>
                <button className="button outline" onClick={exportCsv}>
                  Download evidence CSV
                </button>
              </div>
              <form
                className="actions"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  try {
                    await api("insights", {
                      op: "template",
                      class_id: params.class_id,
                      name: new FormData(f).get("name"),
                      settings: flags,
                    });
                    set(await api("insights", { op: "report", ...params }));
                    setNotice("Template saved.");
                  } catch (e) {
                    setError(message(e));
                  }
                }}
              >
                <label>
                  Template name
                  <input name="name" required />
                </label>
                <button className="chipbtn">Save template</button>
              </form>
              {d.templates.length > 0 && (
                <label>
                  Load a saved template
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const t = d.templates.find(
                        (v) => v.id === e.target.value,
                      );
                      if (t) setFlags({ ...baseSections, ...t.settings });
                    }}
                  >
                    <option value="">Choose a template</option>
                    {d.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {notice && <p role="status">{notice}</p>}
            </section>
            <article className="report panel stack">
              <div>
                <div className="kicker">
                  {demo ? "Fictional demo data · " : ""}Miller Compass · Family
                  learning report
                </div>
                <h1>{s.name}</h1>
                <p>
                  {d.header.class_name} · {d.header.year} · {d.header.teacher}
                </p>
                <p className="muted">
                  {params.from || "Start of school year"} through{" "}
                  {params.to || "latest completed session"}
                </p>
              </div>
              {flags.accuracy && (
                <div>
                  <h3>Understanding</h3>
                  <p>
                    {counts.responses
                      ? counts.correct +
                        " of " +
                        counts.responses +
                        " scored responses were correct (" +
                        numberOrDash(counts.accuracy) +
                        ")."
                      : "There are no scored responses in this period."}
                  </p>
                </div>
              )}
              {flags.participation && (
                <div>
                  <h3>Participation</h3>
                  <p>
                    {counts.responses} responses across {counts.present}{" "}
                    questions for which attendance was confirmed present.
                    Participation {numberOrDash(counts.participation)}.
                  </p>
                </div>
              )}
              {(["lessons", "standards"] as const).map(
                (k) =>
                  flags[k] && (
                    <div key={k}>
                      <h3>
                        {k === "lessons" ? "By lesson" : "By learning standard"}
                      </h3>
                      {Array.from(
                        new Set(
                          d.rows.map(
                            (r) =>
                              (k === "lessons" ? r.lesson : r.standard) ||
                              "Unclassified",
                          ),
                        ),
                      ).map((v) => {
                        const result = summary(
                          d.rows.filter(
                            (r) =>
                              ((k === "lessons" ? r.lesson : r.standard) ||
                                "Unclassified") === v,
                          ),
                        );
                        return (
                          <div className="rowitem" key={v}>
                            <b>{v}</b>
                            <span>
                              {result.correct}/{result.responses} correct ·{" "}
                              {numberOrDash(result.accuracy)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ),
              )}
              {flags.comments && comment && (
                <div>
                  <h3>Teacher comments</h3>
                  <p>{comment}</p>
                </div>
              )}
            </article>
          </>
        )}
      </main>
    </>
  );
}
