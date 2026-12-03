"use client";
import { CommonResults } from "./common-results";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/client";
import { type Dashboard, formatDate } from "@/lib/model";
type Group = { id: string; name: string; role: string };
type Scope = {
  shares: {
    id: string;
    title: string;
    lesson: string;
    subject: string;
    grade: string;
    unit: string;
    standard: string;
    revision: number;
    count: number;
  }[];
  invite?: string;
  members: { id: string; name: string; role: string }[];
  notes: { id: string; at: string; content: Record<string, string> }[];
};
const prompts = {
  objective: "What do we want students to learn?",
  evidence: "How will we know they have learned it?",
  reteach: "How will we respond when they need more instruction?",
  extend: "How will we extend learning after proficiency?",
  action: "Next action, owner and follow-up date",
};
export function Collaboration({
  library,
  data,
  refresh,
  demo = false,
}: {
  library: boolean;
  data: Dashboard;
  refresh: () => Promise<void>;
  demo?: boolean;
}) {
  const [groups, setGroups] = useState<Group[]>([]),
    [selected, choose] = useState(demo ? "math" : ""),
    [d, set] = useState<Scope | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [rev, update] = useState(0),
    [search, setSearch] = useState("");
  const group = library ? null : selected || null;
  const member = groups.find((g) => g.id === group);
  useEffect(() => {
    api<Group[]>("plc", { op: "groups" })
      .then(setGroups)
      .catch((e) => setError(message(e)));
  }, [rev]);
  useEffect(() => {
    set(null);
    setError("");
    let active = true;
    if (library || group)
      api<Scope>("plc", { op: "list", group })
        .then((r) => {
          if (active) set(r);
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    return () => {
      active = false;
    };
  }, [group, library, rev]);
  async function act(p: Record<string, unknown>, msg: string) {
    try {
      setError("");
      const r = await api<{ id?: string }>("plc", { group, ...p });
      if (p.op === "create" || p.op === "join") choose(r.id || "");
      if (p.op === "leave") choose("");
      if (p.op === "copy") await refresh();
      setNotice(msg);
      update((n) => n + 1);
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <div className="stack">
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
      {!library && (
        <section className="panel fields">
          <h3>PLC membership</h3>
          {!demo && (
            <div className="grid2">
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(
                    {
                      op: "create",
                      name: new FormData(e.currentTarget).get("name"),
                    },
                    "PLC created.",
                  );
                }}
              >
                <label>
                  New PLC name
                  <input name="name" required />
                </label>
                <button className="chipbtn">Create PLC</button>
              </form>
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(
                    {
                      op: "join",
                      code: new FormData(e.currentTarget).get("code"),
                    },
                    "PLC joined.",
                  );
                }}
              >
                <label>
                  Private invitation code
                  <input name="code" required />
                </label>
                <button className="chipbtn">Join PLC</button>
              </form>
            </div>
          )}
          <label>
            Open PLC
            <select value={selected} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose a PLC</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.role}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}
      {d && (
        <>
          <section className="panel fields">
            <h3>
              {library
                ? "Shared school assessments"
                : member?.name + " · shared assessments"}
            </h3>
            <p className="muted">
              Shared versions include instructional material. A personal copy
              can be edited independently.
            </p>
            {!demo &&
              (library ||
                member?.role === "owner" ||
                member?.role === "editor") && (
                <form
                  className="fields"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(
                      {
                        op: "share",
                        version: new FormData(e.currentTarget).get("version"),
                      },
                      "Assessment version shared.",
                    );
                  }}
                >
                  <label>
                    Share a published assessment
                    <select name="version" defaultValue="" required>
                      <option value="" disabled>
                        Choose a version
                      </option>
                      {data.assessments
                        .filter((a) => a.version)
                        .map((a) => (
                          <option key={a.id} value={a.version!}>
                            {a.title} · v{a.revision}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div>
                    <button className="button outline small">
                      Share with{" "}
                      {library ? "approved NEMS teachers" : "this PLC"}
                    </button>
                  </div>
                </form>
              )}
            <label>
              Search by title, subject, grade, unit or standard
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {!d.shares.length && (
              <p className="muted">No assessments have been shared here yet.</p>
            )}
            {d.shares
              .filter((v) =>
                [v.title, v.subject, v.grade, v.lesson, v.unit, v.standard]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((v) => (
                <div className="rowitem" key={v.id}>
                  <div>
                    <b>{v.title}</b>
                    <small>
                      Source v{v.revision} · {v.count} questions
                    </small>
                  </div>
                  <button
                    className="chipbtn"
                    onClick={() =>
                      act(
                        { op: "copy", id: v.id },
                        "Private draft added to My Curriculum.",
                      )
                    }
                  >
                    Copy to my curriculum
                  </button>
                </div>
              ))}
          </section>
          {!library && (
            <>
              <CommonResults data={data} shares={d.shares} demo={demo} />
              <section className="panel fields">
                <h3>Members</h3>
                {d.invite && (
                  <>
                    <label>
                      Private invitation code
                      <input readOnly value={d.invite} />
                    </label>
                    <button
                      className="plain"
                      onClick={() =>
                        act({ op: "rotate" }, "Invitation code replaced.")
                      }
                    >
                      Replace invitation code
                    </button>
                  </>
                )}
                {d.members.map((m) => (
                  <div className="rowitem" key={m.id}>
                    <b>{m.name}</b>
                    {member?.role === "owner" && m.role !== "owner" ? (
                      <select
                        aria-label={"Role for " + m.name}
                        value={m.role}
                        onChange={(e) =>
                          act(
                            { op: "role", teacher: m.id, role: e.target.value },
                            "Role updated.",
                          )
                        }
                      >
                        <option value="member">Member</option>
                        <option value="editor">Editor</option>
                      </select>
                    ) : (
                      <span>{m.role}</span>
                    )}
                  </div>
                ))}
                {!demo && member?.role !== "owner" && (
                  <button
                    className="plain"
                    onClick={() =>
                      act(
                        { op: "leave" },
                        "You left this PLC. Your personal curriculum is available in your workspace.",
                      )
                    }
                  >
                    Leave PLC
                  </button>
                )}
              </section>
              {member?.role !== "member" && (
                <form
                  className="panel fields"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(
                      {
                        op: "minutes",
                        content: Object.fromEntries(
                          new FormData(e.currentTarget),
                        ),
                      },
                      "Meeting record saved.",
                    );
                  }}
                >
                  <h3>Record a PLC meeting</h3>
                  <p className="smallmuted">
                    Use class-level observations. Keep individual students’
                    names and results in your private workspace.
                  </p>
                  {Object.entries(prompts).map(([k, p]) => (
                    <label key={k}>
                      {p}
                      <textarea name={k} required={k === "objective"} />
                    </label>
                  ))}
                  <div>
                    <button className="button gold">Save meeting record</button>
                  </div>
                </form>
              )}
              {d.notes.map((n) => (
                <article className="panel stack" key={n.id}>
                  <h3>PLC meeting · {formatDate(n.at)}</h3>
                  {Object.entries(prompts).map(
                    ([k, label]) =>
                      n.content[k] && (
                        <div key={k}>
                          <b>{label}</b>
                          <p>{n.content[k]}</p>
                        </div>
                      ),
                  )}
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
