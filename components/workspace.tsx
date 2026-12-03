"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  School,
  Folders,
  Library,
  Radio,
  ChartNoAxesColumn,
  NotebookPen,
  FileText,
  UsersRound,
  LibraryBig,
  Settings,
  ShieldCheck,
  ArrowRight,
  LogOut,
} from "lucide-react";
import { tour } from "@/lib/demo-tour";
import { CompleteProfile } from "./complete-profile";
import { Top } from "./brand";
import { Builder } from "./builder";
import { Classes } from "./classes";
import { Admin } from "./admin";
import { api, ApiError, message } from "@/lib/client";
import {
  type Dashboard,
  type Teacher,
  type Draft,
  formatDate,
} from "@/lib/model";
import { Insights } from "./insights";
import { Materials } from "./materials";
import { Collaboration } from "./collaboration";
const nav = [
  ["Dashboard", LayoutDashboard],
  ["My Classes", School],
  ["My Curriculum", Folders],
  ["Question Bank", Library],
  ["Launch CFU", Radio],
  ["Student Analytics", ChartNoAxesColumn],
  ["Interventions", NotebookPen],
  ["Parent Reports", FileText],
  ["My PLCs", UsersRound],
  ["NEMS Shared Library", LibraryBig],
  ["Settings", Settings],
] as const;
type Section = (typeof nav)[number][0] | "Administrator" | "Assessment builder";
type Edit = { id?: string; initial?: Draft; stamp?: string };
export function Workspace({ demo = false }: { demo?: boolean }) {
  const [step, setStep] = useState<number | null>(null);
  const [me, setMe] = useState<Teacher | null>(null),
    [data, setData] = useState<Dashboard | null>(null),
    [section, setSection] = useState<Section>("Dashboard"),
    [edit, setEdit] = useState<Edit>({}),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [practice, setPractice] = useState(false);
  const refresh = useCallback(async () => {
    const d = await api<Dashboard>("workspace", { op: "dashboard" });
    setData(d);
    setMe(d.me);
  }, []);
  const loadMe = useCallback(async () => {
    try {
      const t = await api<Teacher>("workspace", { op: "me" });
      setMe(t);
      if (t.status === "approved") await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        location.replace("/sign-in");
      } else setError(message(e));
    }
  }, [refresh]);
  useEffect(() => {
    void loadMe();
    api<{ practice: boolean }>("mode", {})
      .then((v) => setPractice(v.practice))
      .catch(() => {});
    const follow = () => {
      const s = decodeURIComponent(location.hash.slice(1));
      if (nav.some(([n]) => n === s) || (!demo && s === "Administrator"))
        setSection(s as Section);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [loadMe, demo]);
  function go(s: Section) {
    setSection(s);
    setNotice("");
    setError("");
    if (s !== "Assessment builder")
      history.replaceState(null, "", "#" + encodeURIComponent(s));
    window.scrollTo(0, 0);
  }
  async function openBuilder(id?: string) {
    try {
      if (id) {
        const a = await api<{ id: string; updated_at: string; draft: Draft }>(
          "workspace",
          { op: "assessment", id },
        );
        setEdit({ id, initial: a.draft, stamp: a.updated_at });
      } else setEdit({});
      go("Assessment builder");
    } catch (e) {
      setError(message(e));
    }
  }
  async function logout() {
    if (demo) {
      location.assign("/");
      return;
    }
    try {
      await api("auth", { op: "signout" });
      location.assign("/sign-in");
    } catch (e) {
      setError(message(e));
    }
  }
  if (!me || me.status !== "approved" || !data)
    return (
      <>
        <Top />
        <main id="main" className="narrow stack">
          <div className="kicker">Teacher workspace</div>
          <h1>
            {error
              ? "Workspace unavailable."
              : me?.status === "pending"
                ? "Awaiting approval."
                : me?.status === "disabled"
                  ? "Account disabled."
                  : "Opening workspace…"}
          </h1>
          <p>
            {error ||
              (!me
                ? "Checking your sign-in."
                : me.status === "pending"
                  ? "Your email is verified. An administrator needs to approve your account before you can create classes."
                  : me.status === "disabled"
                    ? "Contact your platform administrator."
                    : "Loading your classes.")}
          </p>
          {me?.status === "pending" && !me.profile_complete && (
            <CompleteProfile teacher={me} refresh={loadMe} />
          )}
          <div className="actions">
            {me && (
              <button
                className="button outline"
                onClick={() => {
                  setError("");
                  void loadMe();
                }}
              >
                Check account status
              </button>
            )}
            {me ? (
              <button className="plain" onClick={logout}>
                Sign out
              </button>
            ) : (
              <Link className="plain" href="/sign-in">
                Teacher sign in
              </Link>
            )}
          </div>
        </main>
      </>
    );
  const classes = data.classes.filter((c) => !c.archived),
    published = data.assessments.filter((a) => a.version),
    sessions = data.sessions;
  const active = sessions.filter(
    (s) => !s.ended && Date.parse(s.expires) > Date.now(),
  );
  return (
    <>
      <Top workspace demo={demo} />
      <div className="workspace">
        <nav className="sidebar" aria-label="Teacher navigation">
          <div className="kicker">Teacher workspace</div>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={"navitem " + (section === name ? "active" : "")}
              aria-current={section === name ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
          {me.is_admin && (
            <button
              className={
                "navitem " + (section === "Administrator" ? "active" : "")
              }
              onClick={() => go("Administrator")}
            >
              <ShieldCheck size={17} />
              Administrator
            </button>
          )}
          <button className="navitem" onClick={logout}>
            <LogOut size={17} />
            {demo ? "Exit demo" : "Sign out"}
          </button>
        </nav>
        <main id="main" className="canvas">
          <div className="pagehead">
            <div>
              <div className="kicker">
                {demo
                  ? "Fictional demo data"
                  : practice
                    ? "Fictional practice workspace"
                    : "Private teacher workspace"}{" "}
                · {me.department}
              </div>
              <h1>
                {section === "Dashboard"
                  ? demo
                    ? "Seventh-grade mathematics"
                    : "Welcome, " + me.first_name + "."
                  : section}
              </h1>
            </div>
            {section === "Dashboard" && (
              <button className="button gold" onClick={() => go("Launch CFU")}>
                Launch CFU <ArrowRight size={16} />
              </button>
            )}
          </div>
          {demo && (
            <section className="demoControls">
              <div className="between">
                <span className="kicker">
                  Fictional classroom · Robin Ellis
                </span>
                <div className="actions">
                  {step === null && (
                    <button
                      className="plain"
                      onClick={() => {
                        setStep(0);
                        go("My Classes");
                      }}
                    >
                      Start guided tour
                    </button>
                  )}
                  <button
                    className="plain"
                    onClick={async () => {
                      if (
                        !confirm(
                          "Reset your sample workspace and close your current faculty room?",
                        )
                      )
                        return;
                      const code = sessionStorage.getItem("mc-faculty-room");
                      if (code) {
                        try {
                          await api("demo", { op: "reset", code });
                        } catch (err) {
                          if (!message(err).includes("expired")) {
                            setError(message(err));
                            return;
                          }
                        }
                        sessionStorage.removeItem("mc-faculty-room");
                      }
                      const { resetExample } =
                        await import("@/lib/demo-workspace");
                      resetExample();
                      location.assign("/demo");
                    }}
                  >
                    Reset demo
                  </button>
                </div>
              </div>
              {step !== null && (
                <div className="callout fields">
                  <div className="kicker">
                    Guided tour · {step + 1} of {tour.length}
                  </div>
                  <h3>{tour[step][0]}</h3>
                  <p>{tour[step][2]}</p>
                  <div className="actions">
                    <button
                      className="button small gold"
                      onClick={() => {
                        if (step + 1 === tour.length) {
                          setStep(null);
                          go("Dashboard");
                        } else {
                          setStep(step + 1);
                          const dest = tour[step + 1][1];
                          if (dest === "Assessment builder") void openBuilder();
                          else go(dest);
                        }
                      }}
                    >
                      {step === 9 ? "Finish tour" : "Next step"}
                    </button>
                    <button className="plain" onClick={() => setStep(null)}>
                      Exit tour
                    </button>
                  </div>
                </div>
              )}
              {(section === "Dashboard" || section === "Launch CFU") && (
                <>
                  <div className="grid2 demoModes">
                    <a className="panel modeCard" href="/demo/simulated">
                      <Radio size={23} />
                      <h3>Simulated Classroom</h3>
                      <p>
                        Run a timed CFU with fictional students who join and
                        respond automatically.
                      </p>
                      <b>Choose a scenario →</b>
                    </a>
                    <a className="panel modeCard" href="/demo/faculty">
                      <UsersRound size={23} />
                      <h3>Interactive Classroom</h3>
                      <p>
                        Invite colleagues by QR code. Build an empty roster
                        together using fictional identities.
                      </p>
                      <b>Open the faculty lobby →</b>
                    </a>
                  </div>
                  <Link className="textlink" href="/demo/join">
                    Join a faculty demo with a code
                  </Link>
                </>
              )}
            </section>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {section === "Dashboard" && (
            <div className="stack">
              {(!classes.length || !published.length || !sessions.length) && (
                <div className="callout stack">
                  <h3>Your first classroom check</h3>
                  <p>
                    {!classes.length
                      ? "Create a school year and name your class periods. Your students can build the roster when they join."
                      : !published.length
                        ? "Create your questions and choose a time limit for each. Publish once to use the assessment in every period."
                        : "Open your first lobby. Students can scan the QR code or enter the six-digit code."}
                  </p>
                  <div>
                    <button
                      className="button outline small"
                      onClick={() =>
                        !classes.length
                          ? go("My Classes")
                          : !published.length
                            ? openBuilder()
                            : go("Launch CFU")
                      }
                    >
                      {!classes.length
                        ? "Set up my classes"
                        : !published.length
                          ? "Create an assessment"
                          : "Open a lobby"}{" "}
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
              <div className="grid3 stats">
                {[
                  [classes.length, "Active classes"],
                  [published.length, "Published CFUs"],
                  [active.length, "Live sessions"],
                ].map(([n, l]) => (
                  <div className="tile" key={l}>
                    <strong>{n}</strong>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              <section className="panel">
                <div className="between">
                  <h3>Recent sessions</h3>
                  <button className="plain" onClick={() => go("Launch CFU")}>
                    Launch a check
                  </button>
                </div>
                {!sessions.length && (
                  <p className="muted">
                    Your class results will appear after a session.
                  </p>
                )}
                {sessions.slice(0, 6).map((s) => (
                  <Link
                    className="rowitem"
                    key={s.id}
                    href={
                      demo
                        ? "/demo?class=" + s.class_id + "#Student%20Analytics"
                        : "/room/" + s.id
                    }
                  >
                    <div>
                      <b>{s.title}</b>
                      <small>
                        {s.class_name} · {formatDate(s.started)}
                      </small>
                    </div>
                    <span className="status">
                      {active.some((a) => a.id === s.id)
                        ? "Live · resume"
                        : s.answers
                          ? Math.round((100 * s.correct) / s.answers) +
                            "% correct · review"
                          : "Review session"}{" "}
                      <ArrowRight size={13} />
                    </span>
                  </Link>
                ))}
              </section>
              <section className="panel">
                <h3>My class periods</h3>
                {!classes.length && (
                  <p className="muted">
                    Your periods will appear here after setup.
                  </p>
                )}
                {classes.map((c) => (
                  <div className="rowitem" key={c.id}>
                    <div>
                      <b>{c.name}</b>
                      <small>
                        {c.subject} ·{" "}
                        {data.years.find((y) => y.id === c.year_id)?.name}
                      </small>
                    </div>
                    <span>{c.size} rostered</span>
                  </div>
                ))}
              </section>
            </div>
          )}
          {section === "My Classes" && (
            <Classes data={data} refresh={refresh} demo={demo} />
          )}
          {section === "Assessment builder" && (
            <Builder
              {...edit}
              onSaved={() => {
                refresh()
                  .then(() => {
                    go("My Curriculum");
                    setNotice(
                      "Assessment saved. Published versions are available in Launch CFU.",
                    );
                  })
                  .catch((e) => setError(message(e)));
              }}
            />
          )}
          {(section === "My Curriculum" || section === "Question Bank") && (
            <Materials
              bank={section === "Question Bank"}
              data={data}
              edit={openBuilder}
              refresh={refresh}
              fromQuestions={(draft) => {
                setEdit({ initial: draft });
                go("Assessment builder");
              }}
            />
          )}
          {section === "Launch CFU" && (
            <div className="stack">
              <form
                className="panel fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (demo) {
                    location.assign(
                      "/demo/simulated?assessment=" +
                        encodeURIComponent(String(form.version_id)),
                    );
                    return;
                  }
                  try {
                    const r = await api<{ id: string }>("workspace", {
                      op: "open",
                      ...form,
                    });
                    location.assign("/room/" + r.id);
                  } catch (e) {
                    setError(message(e));
                  }
                }}
              >
                <h3>Open a classroom lobby</h3>
                <label>
                  Class period
                  <select name="class_id" required defaultValue="">
                    <option value="" disabled>
                      Choose a class
                    </option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ·{" "}
                        {data.years.find((y) => y.id === c.year_id)?.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Published assessment
                  <select name="version_id" required defaultValue="">
                    <option value="" disabled>
                      Choose an assessment
                    </option>
                    {published.map((a) => (
                      <option key={a.id} value={a.version!}>
                        {a.title} · v{a.revision}
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <button
                    className="button gold"
                    disabled={!classes.length || !published.length}
                  >
                    Open live lobby
                  </button>
                </div>
                {!published.length && (
                  <button
                    className="plain"
                    type="button"
                    onClick={() => openBuilder()}
                  >
                    Create your first assessment
                  </button>
                )}
                {!classes.length && (
                  <button
                    className="plain"
                    type="button"
                    onClick={() => go("My Classes")}
                  >
                    Set up a class
                  </button>
                )}
              </form>
              {active.map((s) => (
                <Link
                  key={s.id}
                  className="card rowitem"
                  href={
                    demo
                      ? "/demo?class=" + s.class_id + "#Student%20Analytics"
                      : "/room/" + s.id
                  }
                >
                  <b>
                    {s.class_name} · {s.title}
                  </b>
                  Resume session →
                </Link>
              ))}
            </div>
          )}
          {["Student Analytics", "Interventions", "Parent Reports"].includes(
            section,
          ) && <Insights mode={section} data={data} demo={demo} />}
          {(section === "My PLCs" || section === "NEMS Shared Library") && (
            <Collaboration
              demo={demo}
              library={section === "NEMS Shared Library"}
              data={data}
              refresh={refresh}
            />
          )}
          {section === "Settings" && demo && (
            <section className="panel">
              <h3>Demo workspace</h3>
              <p>
                Changes in this browser expire after 45 minutes. Your real
                account settings are available through Teacher Login.
              </p>
            </section>
          )}
          {section === "Settings" && !demo && (
            <form
              className="panel fields"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api("workspace", {
                    op: "settings",
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  });
                  await refresh();
                  setNotice("Settings saved.");
                } catch (e) {
                  setError(message(e));
                }
              }}
            >
              <h3>Teacher account</h3>
              <p className="muted">{me.email}</p>
              <div className="grid2">
                <label>
                  First name
                  <input
                    name="first_name"
                    required
                    defaultValue={me.first_name}
                  />
                </label>
                <label>
                  Last name
                  <input
                    name="last_name"
                    required
                    defaultValue={me.last_name}
                  />
                </label>
              </div>
              <div className="grid2">
                <label>
                  Department
                  <input
                    name="department"
                    required
                    defaultValue={me.department}
                  />
                </label>
                <label>
                  Grades
                  <input name="grades" defaultValue={me.grades} />
                </label>
              </div>
              <h3>Default instructional thresholds</h3>
              <div className="grid2">
                <label>
                  Quick Check begins at (%)
                  <input
                    type="number"
                    min={0}
                    max={99}
                    name="lower"
                    required
                    defaultValue={me.lower_bound}
                  />
                </label>
                <label>
                  Move On begins at (%)
                  <input
                    type="number"
                    min={1}
                    max={100}
                    name="upper"
                    required
                    defaultValue={me.upper_bound}
                  />
                </label>
              </div>
              <div>
                <button className="button gold">Save settings</button>
              </div>
            </form>
          )}
          {section === "Administrator" && me.is_admin && <Admin />}
        </main>
      </div>
    </>
  );
}
