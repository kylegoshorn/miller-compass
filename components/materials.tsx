"use client";
import { useCallback, useEffect, useState } from "react";
import { Folder, Plus } from "lucide-react";
import { api, message } from "@/lib/client";
import {
  emptyDraft,
  type Dashboard,
  type Draft,
  type Question,
} from "@/lib/model";

type FolderItem = {
  id: string;
  name: string;
  parent_id: string | null;
  position: number;
};
type Filing = { folder_id: string | null; assessment_id: string };
type BankItem = {
  question: Question;
  id: string;
  index: number;
  source: string;
  standard: string;
  subject?: string;
  grade?: string;
  tags?: string;
};
type Props = {
  data: Dashboard;
  bank: boolean;
  edit: (id?: string) => void;
  refresh: () => Promise<void>;
  fromQuestions: (draft: Draft) => void;
};
export function Materials({ bank, data, edit, refresh, fromQuestions }: Props) {
  const [folders, setFolders] = useState<FolderItem[]>([]),
    [filing, setFiling] = useState<Filing[]>([]),
    [items, setItems] = useState<BankItem[]>([]),
    [current, setCurrent] = useState(""),
    [search, setSearch] = useState(""),
    [kind, setKind] = useState(""),
    [target, setTarget] = useState(""),
    [note, setNote] = useState(""),
    [error, setError] = useState("");
  const load = useCallback(async () => {
    if (bank) {
      setItems(await api("materials", { op: "bank" }));
    } else {
      const r = await api<{ folders: FolderItem[]; filing: Filing[] }>(
        "materials",
        { op: "list" },
      );
      setFolders(r.folders);
      setFiling(r.filing);
    }
  }, [bank]);
  useEffect(() => {
    setSearch("");
    setNote("");
    setError("");
    load().catch((e) => setError(message(e)));
  }, [load]);
  async function action(p: Record<string, unknown>) {
    setError("");
    try {
      await api("materials", p);
      await load();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    }
  }
  function path(f: FolderItem) {
    const names = [f.name];
    let parent = folders.find((v) => v.id === f.parent_id);
    while (parent) {
      names.unshift(parent.name);
      parent = folders.find((v) => v.id === parent!.parent_id);
    }
    return names.join(" / ");
  }
  const currentFolder = folders.find((v) => v.id === current);
  const rows = data.assessments.filter((a) =>
    search
      ? a.title.toLowerCase().includes(search.toLowerCase())
      : (filing.find((v) => v.assessment_id === a.id)?.folder_id || "") ===
        current,
  );
  return (
    <div className="stack">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {note && (
        <p className="notice" role="status">
          {note}
        </p>
      )}
      {bank ? (
        <>
          <section className="panel fields">
            <h3>Reusable questions</h3>
            <label>
              Search questions, subjects, grades, tags or standards
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="grid2">
              <label>
                Question type
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="">All types</option>
                  <option value="choice">Multiple choice</option>
                  <option value="boolean">True or false</option>
                  <option value="multi">Multiple select</option>
                </select>
              </label>
              <label>
                Copy into
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">New assessment</option>
                  {data.assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <div className="panel">
            {!items.length && (
              <p>Create an assessment to start your question bank.</p>
            )}
            {items
              .filter(
                (v) =>
                  (!kind || kind === v.question.kind) &&
                  [
                    v.question.prompt,
                    v.source,
                    v.standard,
                    v.subject,
                    v.grade,
                    v.tags,
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )
              .map((item) => (
                <div className="rowitem" key={item.id + item.index}>
                  <div>
                    <b>{item.question.prompt || "Untitled question"}</b>
                    <small>
                      {item.source} · {item.question.seconds}s
                    </small>
                  </div>
                  <button
                    className="chipbtn"
                    onClick={async () => {
                      if (!target) {
                        fromQuestions({
                          ...emptyDraft(),
                          questions: [structuredClone(item.question)],
                        });
                        return;
                      }
                      if (
                        await action({
                          op: "import_question",
                          source: item.id,
                          index: item.index,
                          target,
                        })
                      ) {
                        await refresh();
                        setNote("Question copied into the selected draft.");
                      }
                    }}
                  >
                    Copy question
                  </button>
                </div>
              ))}
          </div>
        </>
      ) : (
        <>
          <div className="between">
            <button className="button gold" onClick={() => edit()}>
              <Plus size={16} /> Create assessment
            </button>
            <label className="field">
              Search assessments
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Assessment title"
              />
            </label>
          </div>
          <section className="panel fields">
            <div className="between">
              <h3>
                {currentFolder ? path(currentFolder) : "Curriculum folders"}
              </h3>
              {currentFolder && (
                <button
                  className="plain"
                  onClick={() => setCurrent(currentFolder.parent_id || "")}
                >
                  Up one level
                </button>
              )}
            </div>
            <form
              className="actions"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (
                  await action({
                    op: "create",
                    parent: current || null,
                    name: new FormData(f).get("name"),
                  })
                )
                  f.reset();
              }}
            >
              <label className="field">
                New folder
                <input name="name" maxLength={100} required />
              </label>
              <button className="chipbtn">Create folder</button>
            </form>
            {folders
              .filter((f) => (f.parent_id || "") === current)
              .map((f) => (
                <button
                  key={f.id}
                  className="answerpick"
                  onClick={() => setCurrent(f.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain");
                    if (data.assessments.some((a) => a.id === id))
                      void action({ op: "file", id, parent: f.id });
                  }}
                >
                  <Folder size={17} />
                  {f.name}
                </button>
              ))}
            {currentFolder && (
              <details>
                <summary>Manage this folder</summary>
                <form
                  className="fields"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await action({
                      op: "rename",
                      id: current,
                      name: f.get("name"),
                    });
                  }}
                >
                  <label>
                    Folder name
                    <input
                      key={current}
                      name="name"
                      defaultValue={currentFolder.name}
                      required
                    />
                  </label>
                  <button className="chipbtn">Save name</button>
                </form>
                <label className="field sectionspace">
                  Move folder to
                  <select
                    value={currentFolder.parent_id || ""}
                    onChange={(e) =>
                      action({
                        op: "move",
                        id: current,
                        parent: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Curriculum root</option>
                    {folders
                      .filter((f) => f.id !== current)
                      .map((f) => (
                        <option value={f.id} key={f.id}>
                          {path(f)}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="plain sectionspace"
                  onClick={async () => {
                    if (
                      confirm("Archive this folder and its subfolders?") &&
                      (await action({ op: "archive", id: current }))
                    )
                      setCurrent("");
                  }}
                >
                  Archive folder
                </button>
              </details>
            )}
          </section>
          <section className="panel">
            <h3>Assessments</h3>
            {!rows.length && (
              <p className="muted">
                There are no assessments in this view yet.
              </p>
            )}
            {rows.map((a) => (
              <div
                className="rowitem"
                key={a.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", a.id)}
              >
                <div>
                  <b>{a.title}</b>
                  <small>
                    {a.count} questions ·{" "}
                    {a.revision ? "Published v" + a.revision : "Draft"}
                  </small>
                </div>
                <div className="actions">
                  <button className="chipbtn" onClick={() => edit(a.id)}>
                    Edit
                  </button>
                  <button
                    className="chipbtn"
                    onClick={async () => {
                      try {
                        await api("workspace", { op: "duplicate", id: a.id });
                        await refresh();
                      } catch (e) {
                        setError(message(e));
                      }
                    }}
                  >
                    Duplicate
                  </button>
                  <select
                    aria-label={"Folder for " + a.title}
                    value={
                      filing.find((x) => x.assessment_id === a.id)?.folder_id ||
                      ""
                    }
                    onChange={(e) =>
                      action({
                        op: "file",
                        id: a.id,
                        parent: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Curriculum root</option>
                    {folders.map((f) => (
                      <option value={f.id} key={f.id}>
                        {path(f)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
