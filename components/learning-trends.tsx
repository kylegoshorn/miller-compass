"use client";
import { useEffect, useMemo, useState } from "react";
import { api, message } from "@/lib/client";
import { summary, recommendation, type EvidenceSet } from "@/lib/evidence";
import { compareMatched } from "@/lib/evidence";
import { numberOrDash, type Dashboard } from "@/lib/model";
export function LearningTrends({
  d,
  data,
  cid,
  from,
  to,
  mode,
}: {
  d: EvidenceSet;
  data: Dashboard;
  cid: string;
  from: string;
  to: string;
  mode: string;
}) {
  const [student, choose] = useState(""),
    [other, setOther] = useState(""),
    [otherData, setOtherData] = useState<EvidenceSet | null>(null),
    [error, setError] = useState("");
  const sessions = useMemo(
    () =>
      [
        ...new Map(
          d.rows.map((r) => [
            r.session,
            { id: r.session, title: r.title, at: r.at, lesson: r.lesson },
          ]),
        ).values(),
      ].sort((a, b) => a.at.localeCompare(b.at)),
    [d],
  );
  const [before, setBefore] = useState(""),
    [after, setAfter] = useState("");
  useEffect(() => {
    choose(d.students[0]?.id || "");
    setOther("");
    setOtherData(null);
    const pre = sessions.find((v) => v.title === "The distributive property");
    const post = sessions.find((v) => v.title.includes("follow-up"));
    setBefore(pre?.id || sessions[0]?.id || "");
    setAfter(post?.id || "");
  }, [d, sessions]);
  useEffect(() => {
    let active = true;
    setOtherData(null);
    if (other)
      api<EvidenceSet>("insights", { op: "summary", class_id: other, from, to })
        .then((r) => {
          if (active) setOtherData(r);
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    return () => {
      active = false;
    };
  }, [other, from, to]);
  const rows = d.rows.filter((r) => r.student === student),
    c = summary(rows);
  const base = d.rows.filter((r) => r.session === before),
    post = d.rows.filter((r) => r.session === after);
  const comparable =
    base.length > 0 &&
    post.length > 0 &&
    before !== after &&
    base[0].at < post[0].at &&
    base[0].lesson === post[0].lesson &&
    (() => {
      const a = new Map(base.map((r) => [r.index, r.rubric]));
      const b = new Map(post.map((r) => [r.index, r.rubric]));
      return (
        a.size === b.size && [...a].every(([k, v]) => !!v && b.get(k) === v)
      );
    })();
  const matched = comparable ? compareMatched(d.rows, before, after) : null;
  const commonVersion = base[0]?.version;
  const peer =
    otherData?.rows.filter(
      (r) => r.version === commonVersion && r.session !== before,
    ) || [];
  const excellent = d.students
    .map((s) => ({
      ...s,
      ...summary(d.rows.filter((r) => r.student === s.id)),
    }))
    .filter(
      (s) =>
        s.responses >= 3 &&
        recommendation(
          s.correct,
          s.responses,
          data.me.lower_bound,
          data.me.upper_bound,
        ) === "Move On",
    );
  if (mode === "Interventions")
    return (
      <section className="panel fields">
        <h3>Possible enrichment group</h3>
        <p>
          At least three scored responses and accuracy at or above{" "}
          {data.me.upper_bound}% in this period.
        </p>
        <div className="actions">
          {excellent.map((s) => (
            <span className="chipbtn" key={s.id}>
              {s.name} · {s.correct}/{s.responses}
            </span>
          ))}
          {!excellent.length && "No students meet the selected rule."}
        </div>
      </section>
    );
  return (
    <>
      <section className="panel fields">
        <h3>Individual student profile</h3>
        <label>
          Student
          <select value={student} onChange={(e) => choose(e.target.value)}>
            {d.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <div className="miniStats">
          {[
            [numberOrDash(c.accuracy), "Accuracy"],
            [numberOrDash(c.participation), "Participation"],
            [c.responses, "Scored responses"],
            [c.unanswered, "Unanswered opportunities"],
            [c.absences, "Absent opportunities"],
          ].map(([v, l]) => (
            <div key={l}>
              <b>{v}</b>
              <small>{l}</small>
            </div>
          ))}
        </div>
        <h4>Understanding over time</h4>
        <div className="trendBars">
          {[...new Set(rows.map((r) => r.at.slice(0, 7)))]
            .sort()
            .map((month) => {
              const t = summary(rows.filter((r) => r.at.startsWith(month)));
              return (
                <div className="trendRow" key={month}>
                  <span>{month}</span>
                  <div className="track">
                    <i style={{ width: (t.accuracy || 0) + "%" }} />
                  </div>
                  <b>
                    {numberOrDash(t.accuracy)} · {t.responses} responses
                  </b>
                </div>
              );
            })}
        </div>
      </section>
      <section className="panel fields">
        <h3>Before and after reteaching</h3>
        <div className="grid2">
          <label>
            Original assessment
            <select value={before} onChange={(e) => setBefore(e.target.value)}>
              <option value="">Choose</option>
              {sessions.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.title} · {v.at.slice(0, 10)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Follow-up assessment
            <select value={after} onChange={(e) => setAfter(e.target.value)}>
              <option value="">Choose</option>
              {sessions
                .filter((v) => v.id !== before)
                .map((v) => (
                  <option value={v.id} key={v.id}>
                    {v.title} · {v.at.slice(0, 10)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {matched ? (
          <p className="notice">
            {numberOrDash(matched.before.accuracy)} before ·{" "}
            {numberOrDash(matched.after.accuracy)} after. {matched.students}{" "}
            students answered {matched.before.responses} matched question pairs.
            This describes the students and questions present in both checks.
          </p>
        ) : (
          <p className="muted">
            Choose a later check of the same lesson with the same scored items
            to compare matched responses.
          </p>
        )}
      </section>
      <section className="panel fields">
        <h3>Compare my class periods</h3>
        <p>
          Compare the original assessment selected above with the same published
          version in another class.
        </p>
        <label>
          Other class period
          <select value={other} onChange={(e) => setOther(e.target.value)}>
            <option value="">Choose another class</option>
            {data.classes
              .filter((v) => v.id !== cid)
              .map((v) => (
                <option value={v.id} key={v.id}>
                  {v.name}
                </option>
              ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        {otherData &&
          (peer.length ? (
            <div className="grid2">
              {[base, peer].map((r, i) => {
                const t = summary(r);
                return (
                  <div key={i}>
                    <b>
                      {i ? otherData.header.class_name : d.header.class_name}
                    </b>
                    <p>
                      {numberOrDash(t.accuracy)} correct · {t.responses}/
                      {t.present} responses
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p>No results for the identical version in this period.</p>
          ))}
      </section>
    </>
  );
}
