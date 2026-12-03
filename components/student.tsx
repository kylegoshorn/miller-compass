"use client";
import { useEffect, useState } from "react";
import { Top } from "./brand";
import { api, message } from "@/lib/client";
import { useRoom, Timer } from "./live-hooks";
import { Results } from "./live-parts";
import { CheckCircle2, ArrowRight } from "lucide-react";
export function Student() {
  const [code, setCode] = useState(""),
    [room, setRoom] = useState(""),
    [title, setTitle] = useState(""),
    [locked, setLocked] = useState(false),
    [entered, setEntered] = useState(false),
    [query, setQuery] = useState(""),
    [matches, setMatches] = useState<{ id: string; name: string }[]>([]),
    [newName, form] = useState(false),
    [error, errorSet] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<number[]>([]);
  const { data: r, err, refresh, offset } = useRoom("guest", room, entered);
  async function lookup(value: string) {
    errorSet("");
    setBusy(true);
    try {
      const v = await api<{ title: string; locked: boolean }>("guest", {
        op: "lookup",
        code: value,
      });
      setRoom(value);
      setTitle(v.title);
      setLocked(v.locked);
      try {
        await api("guest", { op: "state", code: value });
        setEntered(true);
      } catch {
        setEntered(false);
      }
    } catch (e) {
      errorSet(message(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const c = new URLSearchParams(location.search).get("code");
    if (c && /^\d{6}$/.test(c)) {
      setCode(c);
      void lookup(c);
    }
  }, []);
  useEffect(() => {
    if (query.trim().length < 2 || entered || !room) {
      setMatches([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      api<{ id: string; name: string }[]>("guest", {
        op: "search",
        code: room,
        query,
      })
        .then((rows) => {
          if (active) setMatches(rows);
        })
        .catch((e) => {
          if (active) errorSet(message(e));
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, room, entered]);
  useEffect(() => {
    setSelected(r?.own_choices || []);
  }, [r?.attempt, r?.submitted]);
  async function join(p: Record<string, unknown>) {
    setBusy(true);
    errorSet("");
    try {
      const result = await api<{ issue?: string }>("guest", {
        ...p,
        code: room,
      });
      if (result.issue) {
        errorSet(result.issue);
        return;
      }
      setEntered(true);
    } catch (e) {
      errorSet(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    errorSet("");
    try {
      await api("guest", {
        op: "answer",
        code: room,
        attempt: r?.attempt,
        choices: selected,
      });
      await refresh();
    } catch (e) {
      errorSet(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Top />
      <main id="main" className="narrow stack">
        <div>
          <div className="kicker">Student session</div>
          <h1>{room ? title : "Join your class."}</h1>
        </div>
        {(error || err) && (
          <div className="error" role="alert">
            {error || err}
          </div>
        )}
        {!room ? (
          <form
            className="panel fields"
            onSubmit={(e) => {
              e.preventDefault();
              void lookup(code);
            }}
          >
            <label>
              Six-digit session code
              <input
                inputMode="numeric"
                autoComplete="off"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                required
                placeholder="000000"
              />
            </label>
            <button className="button gold" disabled={busy}>
              Find session <ArrowRight size={16} />
            </button>
          </form>
        ) : !entered ? (
          <div className="panel fields">
            {locked ? (
              <>
                <h3>The lobby is locked.</h3>
                <p>Ask your teacher to let you in.</p>
                <button className="chipbtn" onClick={() => lookup(room)}>
                  Check again
                </button>
              </>
            ) : (
              <>
                <h3>Find your name</h3>
                <label>
                  Search by first name
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Type at least two letters"
                    maxLength={48}
                  />
                </label>
                {matches.map((v) => (
                  <button
                    key={v.id}
                    className="answerpick"
                    disabled={busy}
                    onClick={() => join({ op: "claim", student_id: v.id })}
                  >
                    {v.name} <ArrowRight size={15} />
                  </button>
                ))}
                <button className="plain" onClick={() => form(!newName)}>
                  {newName
                    ? "Close registration"
                    : "New to this class? Register your name"}
                </button>
                {newName && (
                  <form
                    className="fields"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void join({
                        op: "register",
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                      });
                    }}
                  >
                    <label>
                      First name
                      <input
                        name="first_name"
                        required
                        maxLength={48}
                        autoComplete="off"
                      />
                    </label>
                    <label>
                      Last initial
                      <input
                        name="initial"
                        required
                        maxLength={1}
                        autoComplete="off"
                      />
                    </label>
                    <button disabled={busy} className="button gold">
                      Request to join
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        ) : r ? (
          <section className="panel stack">
            <div
              className={
                r.attempt && !r.closed
                  ? "between studentQuestionHeader"
                  : "between"
              }
            >
              <span className="status joined">{r.name}</span>
              {r.attempt && <Timer room={r} offset={offset} />}
            </div>
            {r.seat_state === "pending" ? (
              <>
                <h2>Waiting for approval.</h2>
                <p>Your teacher will check your name.</p>
              </>
            ) : !r.attempt ? (
              <>
                <h2>You’re in.</h2>
                <p>Wait here for your teacher to start the first question.</p>
              </>
            ) : (
              <>
                <div className="kicker">
                  Question {(r.index ?? 0) + 1} of {r.total}
                </div>
                <h2>{r.question?.prompt}</h2>
                {r.question?.kind === "multi" && (
                  <p className="smallmuted">Select all that apply.</p>
                )}
                {r.question?.options.map((o, i) => (
                  <button
                    key={o.id}
                    className="answerpick"
                    aria-pressed={selected.includes(o.id)}
                    disabled={
                      busy || r.submitted || r.closed || r.pause_ms != null
                    }
                    onClick={() =>
                      setSelected((prev) =>
                        r.question?.kind === "multi"
                          ? prev.includes(o.id)
                            ? prev.filter((v) => v !== o.id)
                            : [...prev, o.id]
                          : [o.id],
                      )
                    }
                  >
                    <span className="letter">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {o.text}
                  </button>
                ))}
                {r.submitted ? (
                  <p className="notice inline">
                    <CheckCircle2 size={16} /> Answer submitted
                  </p>
                ) : (
                  !r.closed && (
                    <button
                      className="button gold"
                      disabled={!selected.length || busy || r.pause_ms != null}
                      onClick={submit}
                    >
                      Submit answer
                    </button>
                  )
                )}
                {r.closed && !r.released && (
                  <p className="muted">Wait for your teacher to continue.</p>
                )}
                {r.result && <Results r={r.result} />}
              </>
            )}
          </section>
        ) : !err ? (
          <p>Connecting to the classroom…</p>
        ) : null}
        {room && (
          <button
            className="plain"
            onClick={() => {
              location.assign("/join");
            }}
          >
            Enter a session code
          </button>
        )}
      </main>
    </>
  );
}
