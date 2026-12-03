"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Monitor,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MinusCircle,
} from "lucide-react";
import { Top, Back } from "./brand";
import { useRoom, Timer } from "./live-hooks";
import { JoinCode, Results } from "./live-parts";
import { api, message } from "@/lib/client";
import { numberOrDash } from "@/lib/model";
export function TeacherRoom({ id }: { id: string }) {
  const { data: r, err, refresh, offset } = useRoom("room", id);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function act(op: string, extra: Record<string, unknown> = {}) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("room", { id, op, attempt: r?.attempt || null, ...extra });
      await refresh();
    } catch (e) {
      setError(message(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  const btn = (
    name: string,
    op: string,
    extra: Record<string, unknown> = {},
    gold = false,
  ) => (
    <button
      className={"button " + (gold ? "gold" : "outline") + " small"}
      disabled={busy}
      onClick={() => act(op, extra)}
    >
      {name}
    </button>
  );
  return (
    <>
      <Top workspace />
      <main id="main" className="widepage">
        <Back />
        {(err || error) && (
          <p className="error" role="alert">
            {error || err}
          </p>
        )}
        {!r ? (
          <p>Opening teacher view…</p>
        ) : (
          <div className="board">
            <div className="pagehead">
              <div>
                <div className="kicker">
                  {r.ended ? "Completed session" : "Private teacher view"} ·{" "}
                  {r.class_name}
                </div>
                <h1>{r.title}</h1>
              </div>
              {!r.ended && (
                <a
                  className="button outline"
                  target="_blank"
                  rel="noreferrer"
                  href={"/projector#" + r.projector}
                >
                  <Monitor size={17} /> Open projector
                </a>
              )}
            </div>
            {r.ended ? (
              <>
                <section className="panel">
                  <h3>Session review</h3>
                  <p className="muted">
                    Review each attempt and individual response. Unanswered and
                    absent students are listed separately.
                  </p>
                </section>
                {!r.history?.length && (
                  <p>This session ended before the first question.</p>
                )}
                {r.history?.map((h) => (
                  <details className="panel" key={h.ordinal}>
                    <summary>
                      Attempt {h.ordinal} · {h.prompt} ·{" "}
                      {h.skipped ? "Skipped" : numberOrDash(h.result.accuracy)}
                    </summary>
                    <div className="sectionspace stack">
                      {!h.skipped && <Results r={h.result} privateView />}
                      <table>
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Evidence</th>
                            <th>Selected choices</th>
                          </tr>
                        </thead>
                        <tbody>
                          {h.students.map((u) => (
                            <tr key={u.id}>
                              <td>{u.name}</td>
                              <td>{u.status}</td>
                              <td>
                                {u.choices
                                  ?.map((i) => String.fromCharCode(65 + i))
                                  .join(", ") || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ))}
                <Link className="textlink" href="/workspace">
                  Return to dashboard
                </Link>
              </>
            ) : (
              <>
                <div className="twopane">
                  <section className="panel stack">
                    <div>
                      <div className="kicker">Classroom access</div>
                      <JoinCode code={r.code} />
                    </div>
                    <div className="miniStats">
                      {[
                        [r.expected ?? r.members.length, "Expected"],
                        [
                          r.members.filter((m) => m.state === "joined").length,
                          "Connected",
                        ],
                        [r.pending.length, "Pending"],
                      ].map(([n, l]) => (
                        <div key={l}>
                          <b>{n}</b>
                          <small>{l}</small>
                        </div>
                      ))}
                    </div>
                    <div className="actions">
                      {btn(r.locked ? "Unlock lobby" : "Lock lobby", "lock", {
                        value: !r.locked,
                      })}
                    </div>
                    <label className="checklabel">
                      <input
                        type="checkbox"
                        checked={r.show_action}
                        onChange={(e) =>
                          act("show_action", { value: e.target.checked })
                        }
                      />{" "}
                      Show recommendation on projector
                    </label>
                  </section>
                  <section className="panel stack">
                    <div className="between">
                      <span className="kicker">
                        {r.attempt
                          ? "Question " +
                            ((r.index ?? 0) + 1) +
                            " of " +
                            r.total
                          : "Registration lobby"}
                      </span>
                      {r.attempt && <Timer room={r} offset={offset} />}
                    </div>
                    <h2>{r.question?.prompt || "Ready when your class is."}</h2>
                    {!r.attempt ? (
                      <>
                        <p className="muted">
                          Compare the names below with the students in front of
                          you. Approve new registrations before you begin.
                        </p>
                        <div>
                          {btn("Launch first question", "next", {}, true)}
                        </div>
                      </>
                    ) : (
                      <>
                        <p>
                          {r.responses} of {r.present} present students have
                          responded.
                        </p>
                        {!r.closed ? (
                          <div className="actions">
                            {btn(
                              r.pause_ms != null
                                ? "Resume timer"
                                : "Pause timer",
                              r.pause_ms != null ? "resume" : "pause",
                            )}
                            {btn("Add 15 seconds", "extend")}
                            {btn("Close question", "close", {}, true)}
                            {btn("Skip question", "skip")}
                          </div>
                        ) : (
                          <>
                            {r.result && <Results r={r.result} privateView />}
                            {r.skipped && (
                              <p className="muted">Question skipped.</p>
                            )}
                            <div className="actions">
                              {!r.skipped &&
                                !r.released &&
                                btn(
                                  "Release class results",
                                  "release",
                                  {},
                                  true,
                                )}
                              {r.released && (
                                <span className="status joined">
                                  Results released
                                </span>
                              )}
                              {(r.index ?? 0) < r.total - 1 &&
                                btn("Next question", "next")}
                              {btn("Repeat question", "repeat")}
                            </div>
                            {r.result && (
                              <label className="field">
                                Instructional decision
                                <select
                                  value={r.result.override || ""}
                                  onChange={(e) =>
                                    act("override", { action: e.target.value })
                                  }
                                >
                                  <option value="">
                                    Use calculated recommendation
                                  </option>
                                  {["Reteach", "Quick Check", "Move On"].map(
                                    (v) => (
                                      <option key={v}>{v}</option>
                                    ),
                                  )}
                                </select>
                              </label>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </section>
                </div>
                <section className="panel">
                  <div className="between">
                    <h3>Pending registrations</h3>
                    {r.pending.length > 0 &&
                      btn(
                        "Approve all (" + r.pending.length + ")",
                        "approve",
                        { ids: r.pending.map((p) => p.id) },
                        true,
                      )}
                  </div>
                  {!r.pending.length && (
                    <p className="muted">New names appear here for approval.</p>
                  )}
                  {r.pending.map((p) => (
                    <div className="rowitem" key={p.id}>
                      <b>{p.name}</b>
                      <div className="actions">
                        {btn("Approve", "approve", { ids: [p.id] })}
                        {btn("Reject", "reject", { ids: [p.id] })}
                      </div>
                    </div>
                  ))}
                </section>
                <section className="panel">
                  <h3>Live attendance</h3>
                  {!r.members.length && (
                    <p className="muted">
                      Your roster starts with the first approved registration.
                    </p>
                  )}
                  {r.members.map((m) => {
                    const issue = m.duplicate || m.state === "disconnected";
                    const Icon = issue
                      ? AlertTriangle
                      : m.state === "joined"
                        ? CheckCircle2
                        : m.state === "absent"
                          ? MinusCircle
                          : Clock;
                    return (
                      <div className="rowitem" key={m.id}>
                        <div>
                          <b>{m.name}</b>
                          <span
                            className={
                              "status " +
                              (issue
                                ? "issue"
                                : m.state === "joined"
                                  ? "joined"
                                  : m.state === "absent"
                                    ? ""
                                    : "wait")
                            }
                          >
                            <Icon size={13} />
                            {m.duplicate ? "Identity issue · " : ""}
                            {m.state === "removed" ? "not joined" : m.state}
                          </span>
                          {m.responded && (
                            <small>
                              Submitted{" "}
                              {m.choices
                                ?.map((v) => String.fromCharCode(65 + v))
                                .join(", ")}{" "}
                              · {m.correct ? "Correct" : "Incorrect"}
                            </small>
                          )}
                        </div>
                        <div className="actions">
                          {btn("Reset connection", "reset", {
                            student_id: m.id,
                          })}
                          {m.state !== "absent" &&
                            btn("Mark absent", "absent", { student_id: m.id })}
                          {m.state !== "present" &&
                            m.state !== "joined" &&
                            btn("Mark present", "present", {
                              student_id: m.id,
                            })}
                        </div>
                      </div>
                    );
                  })}
                </section>
                <div>
                  <button
                    disabled={busy}
                    className="button outline"
                    onClick={() => {
                      if (
                        confirm(
                          "Finish this session and save its results? Student access will close.",
                        )
                      )
                        void act("end");
                    }}
                  >
                    Finish session
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}
