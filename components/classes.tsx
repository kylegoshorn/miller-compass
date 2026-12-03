"use client";
import { useState } from "react";
import { api, message } from "@/lib/client";
import type { Dashboard, Period } from "@/lib/model";
export function Classes({
  data,
  refresh,
  demo = false,
}: {
  data: Dashboard;
  refresh: () => Promise<void>;
  demo?: boolean;
}) {
  const [year, setYear] = useState(
      data.years.find((y) => !y.archived)?.id || "",
    ),
    [edit, setEdit] = useState<Period | null>(null),
    [roster, setRoster] = useState<
      { id: string; first_name: string; initial: string }[]
    >([]),
    [selected, setSelected] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const selectedYear = data.years.find((y) => y.id === year);
  const classes = data.classes.filter((c) => c.year_id === year);
  async function send(op: string, p: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    try {
      const d = await api<{ id: string }>("workspace", { op, ...p });
      await refresh();
      return d;
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function showRoster(id: string) {
    try {
      setRoster(await api("workspace", { op: "roster", class_id: id }));
      setSelected(id);
    } catch (e) {
      setErr(message(e));
    }
  }
  return (
    <div className="stack">
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <form
        className="panel fields"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const d = await send("year", Object.fromEntries(new FormData(f)));
          if (d) {
            setYear(d.id);
            f.reset();
          }
        }}
      >
        <h3>School years</h3>
        <div className="grid2">
          <label>
            New school year
            <input
              name="name"
              required
              placeholder="2026–2027"
              maxLength={80}
            />
          </label>
          <div className="actions">
            <button disabled={busy} className="button outline">
              Create school year
            </button>
          </div>
        </div>
      </form>
      {!!data.years.length && (
        <>
          <div className="between">
            <label className="field">
              Viewing school year
              <select
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setEdit(null);
                  setSelected("");
                }}
              >
                {data.years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                    {y.archived ? " · archived" : ""}
                  </option>
                ))}
              </select>
            </label>
            {selectedYear && !selectedYear.archived && (
              <button
                className="plain"
                onClick={() => {
                  if (
                    confirm(
                      "Archive this year and its classes? Its session history remains available.",
                    )
                  )
                    void send("archive_year", { id: year });
                }}
              >
                Archive school year
              </button>
            )}
          </div>
          {!selectedYear?.archived && (
            <form
              key={edit?.id || "new"}
              className="panel fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const p = Object.fromEntries(new FormData(f));
                const names = String(p.name)
                  .split("\n")
                  .map((v) => v.trim())
                  .filter(Boolean);
                if (!names.length) return;
                const ok = await send(
                  edit ? "class" : "classes",
                  edit
                    ? { ...p, id: edit.id, year_id: year }
                    : {
                        year_id: year,
                        classes: names.map((name) => ({ ...p, name })),
                      },
                );
                if (ok) {
                  setEdit(null);
                  f.reset();
                }
              }}
            >
              <h3>{edit ? "Edit class" : "Create class periods"}</h3>
              <label>
                {edit ? "Class name" : "Class names · one per line"}
                <textarea
                  name="name"
                  required
                  defaultValue={edit?.name}
                  placeholder={
                    "Period 1 · Computing Foundations\nPeriod 3 · Web Design"
                  }
                />
              </label>
              <div className="grid3">
                <label>
                  Subject
                  <input
                    name="subject"
                    defaultValue={edit?.subject || data.me.department}
                  />
                </label>
                <label>
                  Grades
                  <input
                    name="grades"
                    defaultValue={edit?.grades || data.me.grades}
                  />
                </label>
                <label>
                  Expected class size (optional)
                  <input
                    name="expected"
                    type="number"
                    min={1}
                    max={500}
                    defaultValue={edit?.expected || ""}
                  />
                </label>
              </div>
              <div className="actions">
                <button className="button gold" disabled={busy}>
                  {edit ? "Save class" : "Create classes"}
                </button>
                {edit && (
                  <button
                    type="button"
                    className="plain"
                    onClick={() => setEdit(null)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
          <section className="panel">
            <h3>Class periods</h3>
            {!classes.length && (
              <p className="muted">
                Add a class above. Its roster can start empty.
              </p>
            )}
            {classes.map((c, i) => (
              <div className="rowitem" key={c.id}>
                <div>
                  <b>
                    {c.name}
                    {c.archived ? " · archived" : ""}
                  </b>
                  <small>
                    {c.subject} · {c.size} rostered
                  </small>
                </div>
                <div className="actions">
                  <button className="chipbtn" onClick={() => showRoster(c.id)}>
                    Roster
                  </button>
                  {!c.archived && (
                    <>
                      <button className="chipbtn" onClick={() => setEdit(c)}>
                        Edit
                      </button>
                      <button
                        className="chipbtn"
                        disabled={!i || busy}
                        onClick={() => {
                          const previous = classes[i - 1];
                          void send("classes", {
                            year_id: year,
                            classes: [
                              { ...previous, position: c.position },
                              { ...c, position: previous.position },
                            ],
                          });
                        }}
                      >
                        Move up
                      </button>
                      <button
                        className="plain"
                        onClick={() => {
                          if (
                            confirm(
                              "Archive this class and retain its history?",
                            )
                          )
                            void send("archive_class", { class_id: c.id });
                        }}
                      >
                        Archive
                      </button>
                      {!c.size && (
                        <button
                          className="plain"
                          onClick={() => {
                            if (confirm("Remove this empty class?"))
                              void send("remove_class", { class_id: c.id });
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </section>
          {selected && (
            <div className="panel fields">
              <h3>
                {data.classes.find((c) => c.id === selected)?.name} roster
              </h3>
              <p className="muted">
                {roster.length
                  ? roster
                      .map((u) => u.first_name + " " + u.initial + ".")
                      .join(" · ")
                  : "The first live lobby will build this roster as you approve students."}
              </p>
              {demo && (
                <a className="textlink" href="/demo/faculty">
                  Build a roster with fictional identities ↗
                </a>
              )}
              {!demo &&
                !data.classes.find((c) => c.id === selected)?.archived && (
                  <form
                    className="fields"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      const ok = await send("add_student", {
                        class_id: selected,
                        ...Object.fromEntries(new FormData(f)),
                      });
                      if (ok) {
                        f.reset();
                        await showRoster(selected);
                      }
                    }}
                  >
                    <div className="grid2">
                      <label>
                        First name
                        <input required name="first_name" maxLength={48} />
                      </label>
                      <label>
                        Last initial
                        <input required name="initial" maxLength={1} />
                      </label>
                    </div>
                    <div>
                      <button className="button outline" disabled={busy}>
                        Add student
                      </button>
                    </div>
                  </form>
                )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
