"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Top, Back } from "./brand";
import { api, message } from "@/lib/client";
import { type LiveDemoView } from "@/lib/demo-room";
import { JoinCode, Results } from "./live-parts";
import { QuestionCountdown } from "./question-countdown";
export function FacultyRoom({
  participant = false,
}: {
  participant?: boolean;
}) {
  const [code, setCode] = useState(""),
    [v, setView] = useState<LiveDemoView | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [clock, setClock] = useState(0),
    [picks, setPicks] = useState<number[]>([]);
  const offset = useRef(0),
    generation = useRef(0),
    active = useRef(false);
  const host = !!v?.seats;
  function show(r: LiveDemoView) {
    offset.current = r.now - Date.now();
    setClock(r.now);
    setView(r);
    setCode(r.code);
  }
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const start =
      p.get("code") ||
      (!participant ? sessionStorage.getItem("mc-faculty-room") : "");
    if (start) setCode(start);
  }, [participant]);
  useEffect(() => {
    if (!/^\d{6}$/.test(code)) return;
    let live = true;
    let pending = false;
    const refresh = async () => {
      if (pending || active.current || document.visibilityState === "hidden")
        return;
      pending = true;
      const turn = generation.current;
      try {
        const r = await api<LiveDemoView>("demo", { op: "view", code });
        if (live && turn === generation.current) {
          show(r);
        }
      } catch (e) {
        if (live && turn === generation.current) {
          setError(message(e));
          setView(null);
        }
      } finally {
        pending = false;
      }
    };
    void refresh();
    const id = setInterval(refresh, 3000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [code]);
  useEffect(() => {
    setPicks([]);
  }, [v?.code, v?.index, v?.round]);
  useEffect(() => {
    if (!v || v.phase !== "question") return;
    const t = setInterval(() => setClock(Date.now() + offset.current), 250);
    return () => clearInterval(t);
  }, [v?.phase, v?.index]);
  async function act(op: string, extra: Record<string, unknown> = {}) {
    if (active.current) return;
    active.current = true;
    generation.current++;
    setBusy(true);
    setError("");
    try {
      const r = await api<LiveDemoView>("demo", {
        op,
        ...(code ? { code } : {}),
        ...(v ? { round: v.round, index: v.index } : {}),
        ...extra,
      });
      if (op === "reset") {
        sessionStorage.removeItem("mc-faculty-room");
        location.replace("/demo");
        return;
      }
      if (op === "open" || op === "again")
        sessionStorage.setItem("mc-faculty-room", r.code);
      show(r);
    } catch (e) {
      setError(message(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  const btn = (
    label: string,
    op: string,
    extra: Record<string, unknown> = {},
    gold = false,
  ) => (
    <button
      disabled={busy}
      className={"button small " + (gold ? "gold" : "outline")}
      onClick={() => act(op, extra)}
    >
      {label}
    </button>
  );
  return (
    <>
      <Top />
      <main id="main" className="widepage stack">
        <Back href="/demo" label="Demo workspace" />
        <div>
          <div className="kicker">Fictional data · Faculty demonstration</div>
          <h1>
            {participant ? "Join the demonstration" : "Interactive Classroom"}
          </h1>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!v &&
          (participant ? (
            <form
              className="panel fields"
              onSubmit={(e) => {
                e.preventDefault();
                setCode(String(new FormData(e.currentTarget).get("code")));
                setError("");
              }}
            >
              <label>
                Faculty demo code
                <input
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  required
                  maxLength={6}
                />
              </label>
              <button className="button gold">Find classroom</button>
            </form>
          ) : (
            <section className="panel stack">
              <h2>Start with an empty roster</h2>
              <p>
                Show the QR code to your audience. Everyone picks a fictional
                identity. You approve the requests as they appear.
              </p>
              <div>{btn("Open a demonstration lobby", "open", {}, true)}</div>
            </section>
          ))}
        {v && (
          <>
            {host && v.phase !== "review" && (
              <section className="panel">
                <JoinCode code={v.code} path="/demo/join" />
                <p className="smallmuted">
                  This room expires at{" "}
                  {new Date(v.expires).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                  .
                </p>
              </section>
            )}
            {v.phase !== "review" && host && (
              <section className="panel fields">
                <div className="between">
                  <h2>Class roster</h2>
                  <span className="status">
                    {v.seats!.filter((s) => s.state === "joined").length} joined
                    · {v.seats!.filter((s) => s.state === "pending").length}{" "}
                    pending
                  </span>
                </div>
                <div className="actions">
                  {v.seats!.some((s) => s.state === "pending") &&
                    btn("Approve pending students", "approve", {}, true)}
                  {btn(v.locked ? "Unlock lobby" : "Lock lobby", "lock")}
                </div>
                {!v.seats!.length && (
                  <p className="muted">
                    Your class is empty. Scan the QR code from another device to
                    request a seat.
                  </p>
                )}
                {v.seats!.map((s) => (
                  <div className="rowitem" key={s.id}>
                    <div>
                      <b>{s.name}</b>
                      <small>
                        {s.duplicate
                          ? "⚠ Duplicate login attempt"
                          : s.state === "joined"
                            ? s.connected
                              ? "✓ Joined"
                              : "⚠ Disconnected"
                            : s.state === "waiting"
                              ? "○ Not joined"
                              : s.state === "absent"
                                ? "− Absent"
                                : "Pending approval"}
                      </small>
                    </div>
                    <div className="actions">
                      {s.state === "pending" ? (
                        <>
                          {btn("Approve", "approve", { id: s.id })}
                          {btn("Reject", "reject", { id: s.id })}
                        </>
                      ) : (
                        <>
                          {btn("Reset seat", "resetSeat", { id: s.id })}
                          {s.state !== "absent" &&
                            btn("Mark absent", "absent", { id: s.id })}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            )}
            {!host && !v.self && v.phase !== "review" && (
              <section className="panel stack">
                <h2>Choose a fictional identity</h2>
                <p>
                  {v.locked
                    ? "The presenter has locked the lobby."
                    : "Use one of these names for the demonstration."}
                </p>
                <div className="aliasGrid">
                  {v.aliases?.map((s) => (
                    <button
                      className="chipbtn"
                      key={s.id}
                      disabled={busy}
                      onClick={() => act("claim", { id: s.id })}
                    >
                      {s.name}
                      <small>{s.state}</small>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {!host && v.self && (
              <div className="notice">
                {v.self.name} ·{" "}
                {v.self.state === "pending"
                  ? "Waiting for presenter approval"
                  : "Joined"}
              </div>
            )}
            {host && v.phase === "lobby" && (
              <div>{btn("Launch first question", "next", {}, true)}</div>
            )}
            {v.question && (
              <section className="panel stack">
                <div
                  className={
                    !host && v.phase === "question"
                      ? "between studentQuestionHeader"
                      : "between"
                  }
                >
                  <span className="kicker">Question {v.index + 1} of 5</span>
                  <QuestionCountdown
                    remainingMs={v.deadline - clock}
                    closed={v.phase !== "question"}
                  />
                </div>
                <h2>{v.question.prompt}</h2>
                {v.result ? (
                  <Results r={v.result} privateView={host} />
                ) : (
                  <>
                    <div className="grid2">
                      {v.question.options.map((o, i) =>
                        host || v.phase !== "question" ? (
                          <div key={i} className="answerpick">
                            {o}
                          </div>
                        ) : (
                          <button
                            className="answerpick"
                            key={i}
                            disabled={v.submitted || clock >= v.deadline}
                            aria-pressed={picks.includes(i)}
                            onClick={() =>
                              setPicks(
                                v.question!.kind === "multi"
                                  ? picks.includes(i)
                                    ? picks.filter((k) => k !== i)
                                    : [...picks, i]
                                  : [i],
                              )
                            }
                          >
                            {o}
                          </button>
                        ),
                      )}
                    </div>
                    {!host &&
                      (v.submitted ? (
                        <p className="notice">Answer submitted</p>
                      ) : v.phase === "question" ? (
                        <button
                          className="button gold"
                          disabled={
                            !picks.length || busy || clock >= v.deadline
                          }
                          onClick={() => act("answer", { picks })}
                        >
                          Submit answer
                        </button>
                      ) : (
                        <p>Waiting for the presenter to release results.</p>
                      ))}
                  </>
                )}
                {host && (
                  <div className="actions">
                    <b>{v.responses} responses</b>
                    {v.phase === "question" ? (
                      btn("Close question", "close")
                    ) : (
                      <>
                        {!v.released && btn("Release results", "release")}
                        {v.index < 4 && btn("Next question", "next", {}, true)}
                        {btn("Finish demonstration", "finish")}
                      </>
                    )}
                  </div>
                )}
              </section>
            )}
            {v.phase === "review" && (
              <section className="panel stack">
                <h2>
                  {host
                    ? "End-of-session analysis"
                    : "This demonstration has ended."}
                </h2>
                {v.review?.map((s) => (
                  <div className="rowitem" key={s.name}>
                    <b>{s.name}</b>
                    <span>
                      {s.correct}/{s.answered} correct · {s.answered}/
                      {s.present} participation
                    </span>
                  </div>
                ))}
                {host && btn("Open returning-student lobby", "again", {}, true)}
              </section>
            )}
            {host && (
              <div>
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Close and reset this fictional room for all its participants?",
                      )
                    )
                      void act("reset");
                  }}
                >
                  Reset this demonstration room
                </button>
              </div>
            )}
          </>
        )}
        <Link className="textlink" href="/demo/simulated">
          Try the simulated classroom
        </Link>
      </main>
    </>
  );
}
