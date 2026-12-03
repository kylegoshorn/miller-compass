import {
  assessments,
  units,
  demoPeriods,
  demoRoster,
  fixtureEvidence,
  plcTeachers,
  beforeId,
  afterId,
} from "./demo-data";
import { summary, type EvidenceSet } from "./evidence";
import {
  type Dashboard,
  type Draft,
  type Period,
  type Year,
  type Teacher,
} from "./model";
const key = "mc-example-workspace-v2";
type SampleDraft = {
  id: string;
  draft: Draft;
  published: Draft | null;
  revision: number;
  updated_at: string;
  folder: string | null;
};
type Folder = {
  id: string;
  name: string;
  parent_id: string | null;
  position: number;
};
type Note = { id: string; at: string; content: Record<string, string> };
type WorkspaceState = {
  expires: number;
  teacher: Teacher;
  years: Year[];
  classes: Period[];
  drafts: SampleDraft[];
  folders: Folder[];
  notes: Record<string, EvidenceSet["notes"]>;
  templates: EvidenceSet["templates"];
  minutes: Note[];
};
function fresh(): WorkspaceState {
  const folders: Folder[] = units.map((name, i) => ({
    id: "unit-" + i,
    name,
    parent_id: null,
    position: i,
  }));
  for (const a of assessments) {
    if (a.id === afterId) continue;
    folders.push({
      id: a.id + "-lesson",
      name: a.draft.lesson,
      parent_id: "unit-" + units.indexOf(a.draft.unit!),
      position: folders.length,
    });
  }
  return {
    expires: Date.now() + 45 * 60000,
    teacher: {
      id: "demo-teacher",
      email: "robin@example.invalid",
      first_name: "Robin",
      last_name: "Ellis",
      department: "Mathematics",
      grades: "7",
      is_admin: false,
      profile_complete: true,
      status: "approved",
      lower_bound: 70,
      upper_bound: 85,
    },
    years: [{ id: "year", name: "2026–2027", archived: false }],
    classes: demoPeriods.map((name, i) => ({
      id: "period-" + i,
      name,
      subject: "Mathematics",
      grades: "7",
      expected: 24,
      year_id: "year",
      position: i,
      size: 24,
      archived: false,
    })),
    drafts: assessments.map((a) => ({
      id: a.id,
      draft: structuredClone(a.draft),
      published: structuredClone(a.draft),
      revision: 1,
      updated_at: a.date + "T16:00:00Z",
      folder: (a.id === afterId ? beforeId : a.id) + "-lesson",
    })),
    folders,
    notes: {},
    templates: [],
    minutes: [
      {
        id: "meeting",
        at: "2026-09-21T16:00:00Z",
        content: {
          objective: "Distribute coefficients to every term in an expression.",
          evidence:
            "Review questions 1 and 3 on the shared distributive property check.",
          reteach:
            "Use algebra tiles and paired examples. Each teacher will check both terms in student explanations.",
          extend:
            "Ask students to write two different expressions for the same area model.",
          action:
            "Robin, Taylor and Morgan will give the common follow-up on September 22 and compare matched evidence.",
        },
      },
    ],
  };
}
export function resetExample() {
  sessionStorage.removeItem(key);
}
function read() {
  let s: WorkspaceState | undefined;
  try {
    s = JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {}
  if (!s || s.expires <= Date.now()) {
    s = fresh();
    save(s);
  }
  return s;
}
const save = (s: WorkspaceState) =>
  sessionStorage.setItem(key, JSON.stringify(s));
const uuid = () => crypto.randomUUID();
function evidence(cid: string, s: WorkspaceState): EvidenceSet {
  const ix = demoPeriods.findIndex((_, i) => cid === "period-" + i);
  const base: EvidenceSet =
    ix < 0
      ? {
          header: {
            class_name:
              s.classes.find((c) => c.id === cid)?.name ||
              "Demonstration class",
            year: "2026–2027",
            teacher: "Robin Ellis",
          },
          students: [],
          rows: [],
          notes: [],
          templates: [],
        }
      : fixtureEvidence(ix);
  return {
    ...base,
    templates: s.templates,
    notes: [...base.notes, ...(s.notes[cid] || [])],
  };
}
export function exampleDashboard(): Dashboard {
  const s = read();
  return {
    me: s.teacher,
    years: s.years,
    classes: s.classes.toSorted((a, b) => a.position - b.position),
    assessments: s.drafts.map((a) => ({
      id: a.id,
      title: a.draft.title,
      lesson: a.draft.lesson,
      count: a.draft.questions.length,
      revision: a.revision || null,
      version: a.published ? a.id : null,
      updated_at: a.updated_at,
    })),
    sessions: demoPeriods
      .flatMap((name, i) => {
        const rows = fixtureEvidence(i).rows;
        return assessments.map((a) => {
          const tally = summary(rows.filter((r) => r.version === a.id));
          return {
            id: "class-" + i + "-" + a.id,
            title: a.draft.title,
            class_id: "period-" + i,
            class_name: name,
            started: a.date + "T16:00:00Z",
            ended: a.date + "T16:06:00Z",
            expires: a.date + "T18:00:00Z",
            answers: tally.responses,
            correct: tally.correct,
          };
        });
      })
      .toSorted((a, b) => b.started.localeCompare(a.started)),
  };
}
export function getExampleDraft(id: string) {
  return read().drafts.find((a) => a.id === id)?.published;
}
type Input = {
  op: string;
  id?: string;
  class_id?: string;
  student_id?: string;
  from?: string;
  to?: string;
  classes?: Period[];
  name?: string;
  year_id?: string;
  parent?: string | null;
  draft?: Draft;
  source?: string;
  target?: string;
  index?: number;
  settings?: Record<string, boolean>;
  students?: string[];
  note?: string;
  content?: Record<string, string>;
  share?: string;
  group?: string;
  version?: string;
  session?: string;
  updated_at?: string;
};
export function exampleApi(area: string, input: unknown): unknown {
  const p = input as Input;
  const s = read(),
    op = p.op;
  const commit = (v: unknown = true) => {
    save(s);
    return v;
  };
  const draft = (id?: string) => {
    const a = s.drafts.find((v) => v.id === id);
    if (!a) throw Error("Choose a sample assessment.");
    return a;
  };
  if (area === "mode") return { practice: false };
  if (area === "workspace") {
    if (op === "me") return s.teacher;
    if (op === "dashboard") return exampleDashboard();
    if (op === "year") {
      const y = { id: uuid(), name: p.name!.trim(), archived: false };
      s.years.push(y);
      return commit(y);
    }
    if (op === "archive_year") {
      s.years.find((y) => y.id === p.id)!.archived = true;
      s.classes
        .filter((c) => c.year_id === p.id)
        .forEach((c) => (c.archived = true));
      return commit();
    }
    if (op === "classes" || op === "class") {
      let changed: Period | undefined;
      for (const c of p.classes || [p as unknown as Period]) {
        const original = s.classes.find((v) => v.id === c.id);
        if (original) {
          Object.assign(original, {
            name: c.name,
            subject: c.subject,
            grades: c.grades,
            position: c.position ?? original.position,
            expected: Number(c.expected) || null,
          });
          changed = original;
        } else {
          changed = {
            id: uuid(),
            year_id: p.year_id!,
            name: c.name,
            subject: c.subject,
            grades: c.grades,
            position: s.classes.length,
            expected: Number(c.expected) || null,
            size: 0,
            archived: false,
          };
          s.classes.push(changed);
        }
      }
      return commit(changed);
    }
    if (op === "archive_class") {
      s.classes.find((c) => c.id === p.class_id)!.archived = true;
      return commit();
    }
    if (op === "remove_class") {
      s.classes = s.classes.filter((c) => c.id !== p.class_id || c.size > 0);
      return commit();
    }
    if (op === "roster")
      return evidence(p.class_id!, s).students.map((v) => ({
        id: v.id,
        first_name: v.name.split(" ")[0],
        initial: v.name.split(" ")[1][0],
      }));
    if (op === "assessment") return draft(p.id);
    if (op === "save" || op === "publish" || op === "duplicate") {
      const old = p.id ? draft(p.id) : undefined;
      const d = structuredClone(op === "duplicate" ? old!.draft : p.draft!);
      if (!d.title.trim()) throw Error("Give the assessment a title.");
      if (
        op === "publish" &&
        (!d.questions.length ||
          d.questions.some(
            (q) =>
              !q.prompt.trim() ||
              !q.correct.length ||
              q.options.some((o) => !o.text.trim()) ||
              q.seconds < 5 ||
              q.seconds > 600,
          ))
      )
        throw Error("Complete all questions and choose the correct answers.");
      if (op === "duplicate") d.title += " (copy)";
      const a =
        op !== "duplicate" && old
          ? old
          : {
              id: uuid(),
              draft: d,
              published: null as Draft | null,
              revision: 0,
              updated_at: "",
              folder: null,
            };
      a.draft = d;
      a.updated_at = new Date().toISOString();
      if (op === "publish") {
        a.published = structuredClone(d);
        a.revision++;
      }
      if (!s.drafts.includes(a)) s.drafts.push(a);
      return commit({ id: a.id, updated_at: a.updated_at });
    }
  }
  if (area === "materials") {
    if (op === "list")
      return {
        folders: s.folders,
        filing: s.drafts.map((a) => ({
          folder_id: a.folder,
          assessment_id: a.id,
        })),
      };
    if (op === "bank")
      return s.drafts.flatMap((a) =>
        a.draft.questions.map((question, index) => ({
          id: a.id,
          index,
          question,
          source: a.draft.title,
          subject: a.draft.subject,
          grade: a.draft.grade,
          standard: a.draft.standard,
          tags: a.draft.tags,
        })),
      );
    if (op === "create") {
      s.folders.push({
        id: uuid(),
        name: p.name!,
        parent_id: p.parent || null,
        position: s.folders.length,
      });
      return commit();
    }
    if (op === "file") {
      draft(p.id).folder = p.parent || null;
      return commit();
    }
    if (op === "import_question") {
      draft(p.target).draft.questions.push(
        structuredClone(draft(p.source).draft.questions[p.index!]),
      );
      return commit();
    }
    const f = s.folders.find((f) => f.id === p.id);
    if (!f) throw Error("Choose a folder.");
    if (op === "rename") {
      f.name = p.name!;
      return commit();
    }
    if (op === "move") {
      let id = p.parent;
      while (id) {
        if (id === f.id) throw Error("A folder cannot contain itself.");
        id = s.folders.find((v) => v.id === id)?.parent_id;
      }
      f.parent_id = p.parent ?? null;
      return commit();
    }
    if (op === "archive") {
      const closed = new Set([f.id]);
      for (let n = 0; n < s.folders.length; n++)
        s.folders.forEach((v) => {
          if (v.parent_id && closed.has(v.parent_id)) closed.add(v.id);
        });
      s.folders = s.folders.filter((v) => !closed.has(v.id));
      s.drafts
        .filter((a) => a.folder && closed.has(a.folder))
        .forEach((a) => (a.folder = null));
      return commit();
    }
  }
  if (area === "insights") {
    const e = evidence(p.class_id!, s);
    if (op === "record") {
      (s.notes[p.class_id!] ??= []).push({
        id: uuid(),
        name: p.name!,
        note: p.note!,
        student_ids: p.students || [],
        created_at: new Date().toISOString(),
      });
      return commit();
    }
    if (op === "template") {
      s.templates.push({
        id: uuid(),
        name: p.name!,
        settings: p.settings || {},
      });
      return commit();
    }
    if (op === "report" && !e.students.some((v) => v.id === p.student_id))
      throw Error("Choose one fictional student.");
    return {
      ...e,
      rows: e.rows.filter(
        (r) =>
          (!p.from || r.at.slice(0, 10) >= p.from) &&
          (!p.to || r.at.slice(0, 10) <= p.to) &&
          (!p.student_id || r.student === p.student_id),
      ),
      students: e.students.filter(
        (v) => !p.student_id || v.id === p.student_id,
      ),
      notes: p.student_id ? [] : e.notes,
    };
  }
  if (area === "plc") {
    if (op === "groups")
      return [
        { id: "math", name: "Seventh-grade mathematics", role: "editor" },
      ];
    if (op === "list") {
      return {
        members: plcTeachers.map((name, i) => ({
          id: "colleague-" + i,
          name,
          role: i === 0 ? "editor" : i === 1 ? "owner" : "member",
        })),
        notes: p.group ? s.minutes : [],
        shares: [beforeId, afterId, "cfu-10"].map((id) => {
          const a = assessments.find((a) => a.id === id)!;
          return {
            id,
            title: a.draft.title,
            revision: 1,
            unit: a.draft.unit,
            subject: "Mathematics",
            grade: "7",
            lesson: a.draft.lesson,
            standard: a.draft.standard,
            count: a.draft.questions.length,
          };
        }),
      };
    }
    if (op === "minutes") {
      s.minutes.unshift({
        id: uuid(),
        at: new Date().toISOString(),
        content: p.content || {},
      });
      return commit();
    }
    if (op === "copy") {
      const d = structuredClone(assessments.find((a) => a.id === p.id)!.draft);
      d.title += " (copy)";
      const a = {
        id: uuid(),
        draft: d,
        revision: 0,
        published: null,
        updated_at: new Date().toISOString(),
        folder: null,
      };
      s.drafts.push(a);
      return commit({ id: a.id });
    }
  }
  if (area === "common") {
    const a = assessments.find((a) => a.id === p.share);
    if (!a) throw Error("Choose a common assessment.");
    if (op === "material") return a.draft;
    if (op === "summary") {
      const rows = [0, 3, 4].flatMap((i) =>
        fixtureEvidence(i).rows.filter((r) => r.version === p.share),
      );
      return {
        version: 1,
        questions: a.draft.questions.map((_, index) => {
          const c = summary(rows.filter((r) => r.index === index));
          return {
            index,
            classes: 3,
            teachers: 3,
            answers: c.responses,
            correct: c.correct,
            present: c.present,
          };
        }),
      };
    }
  }
  throw Error(
    "This demonstration uses a fixed PLC and fictional identities. Use the interactive lobby to practice roster approval.",
  );
}
