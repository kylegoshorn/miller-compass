import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  setupPractice,
  register,
  finishLink,
  runRpc,
  signIn,
  resolveUser,
} from "../scripts/practice-db.mjs";
let db,
  admin,
  teacher,
  other,
  year,
  period,
  version,
  assessment,
  room,
  code,
  projector,
  student;
const hash = () => randomBytes(32).toString("hex");
const alice = hash(),
  bea = hash(),
  otherDevice = hash();
const workspace = (who, p) =>
  runRpc(db, "mc_workspace", p, "authenticated", who);
const live = (who, p) =>
  runRpc(db, "mc_room", { id: room, ...p }, "authenticated", who);
const guest = (p) => runRpc(db, "mc_guest", p, "service_role");
const screen = () =>
  runRpc(db, "mc_screen", { token: projector }, "service_role");
const question = (i) => ({
  prompt: "Fictional question " + (i + 1),
  kind: i === 2 ? "multi" : i === 1 ? "boolean" : "choice",
  options:
    i === 1
      ? [{ text: "True" }, { text: "False" }]
      : [
          { text: "One" },
          { text: "Two", misconception: "Teacher-authored reasoning" },
          { text: "Three" },
        ],
  correct: i === 2 ? [0, 2] : [i === 1 ? 1 : 0],
  seconds: 30 + i * 5,
  shuffle: true,
  explanation: "Released explanation",
});
const draft = {
  title: "Fictional CFU",
  lesson: "Lesson A",
  notes: "Private preparation",
  standard: "Practice A",
  questions: Array.from({ length: 5 }, (_, i) => question(i)),
};
before(async () => {
  db = await setupPractice();
  admin = (await db.query("select id from compass.teachers where is_admin"))
    .rows[0].id;
});
after(async () => {
  await db?.close();
});
test("only invited, verified and approved accounts enter a private workspace", async () => {
  const base = {
    first_name: "Casey",
    last_name: "Fiction",
    department: "Math",
    password: "Long-Practice-Pass!",
    grades: "7",
  };
  await assert.rejects(
    register(db, { ...base, email: "stranger@school.test" }),
  );
  for (const email of ["teacher@school.test", "colleague@school.test"]) {
    const link = await register(db, { ...base, email });
    await assert.rejects(signIn(db, email, base.password));
    await finishLink(db, link, "verify");
    await assert.rejects(finishLink(db, link, "verify"));
    const uid = await resolveUser(db, await signIn(db, email, base.password));
    assert.equal((await workspace(uid, { op: "me" })).status, "pending");
    await assert.rejects(workspace(uid, { op: "dashboard" }));
    await workspace(admin, { op: "admin_status", id: uid, status: "approved" });
    if (email.startsWith("teacher")) teacher = uid;
    else other = uid;
  }
  await assert.rejects(workspace(teacher, { op: "admin_list" }));
});
test("arbitrary periods and versioned five-question check belong to the teacher", async () => {
  year = (await workspace(teacher, { op: "year", name: "2026–2027" })).id;
  await workspace(teacher, {
    op: "classes",
    year_id: year,
    classes: [{ name: "Morning seminar" }, { name: "Studio", expected: 26 }],
  });
  const dash = await workspace(teacher, { op: "dashboard" });
  assert.equal(dash.classes.length, 2);
  period = dash.classes[0].id;
  assert.equal((await workspace(other, { op: "dashboard" })).classes.length, 0);
  await assert.rejects(
    workspace(other, { op: "class", year_id: year, name: "Other" }),
  );
  const rev = await workspace(teacher, { op: "publish", draft });
  version = rev.version;
  assessment = rev.id;
  await assert.rejects(workspace(other, { op: "assessment", id: assessment }));
  await assert.rejects(
    workspace(teacher, {
      op: "publish",
      draft: { ...draft, questions: [{ ...question(0), correct: [8] }] },
    }),
  );
  const updated = structuredClone(draft);
  updated.questions[0].prompt = "Edited for a later class";
  const rev2 = await workspace(teacher, {
    op: "publish",
    id: rev.id,
    updated_at: rev.updated_at,
    draft: updated,
  });
  assert.notEqual(version, rev2.version);
  await assert.rejects(
    workspace(teacher, {
      op: "publish",
      id: rev.id,
      updated_at: rev.updated_at,
      draft: updated,
    }),
  );
  room = (
    await workspace(teacher, {
      op: "open",
      class_id: period,
      version_id: version,
    })
  ).id;
  const r = await live(teacher, { op: "view" });
  code = r.code;
  projector = r.projector;
  assert.match(code, /^\d{6}$/);
  await assert.rejects(live(other, { op: "view" }));
  await assert.rejects(live(admin, { op: "view" }));
  assert.equal((await screen()).members, undefined);
});
test("first lobby builds a roster only after approval and respects lock and attendance", async () => {
  await guest({
    op: "register",
    code,
    first_name: "Ari",
    initial: "F",
    hash: alice,
  });
  await guest({
    op: "register",
    code,
    first_name: "Bea",
    initial: "S",
    hash: bea,
  });
  const pending = await live(teacher, { op: "view" });
  assert.equal(pending.members.length, 0);
  assert.equal(pending.pending.length, 2);
  await assert.rejects(guest({ op: "answer", hash: alice, choices: [0] }));
  await live(teacher, { op: "approve", ids: pending.pending.map((s) => s.id) });
  const joined = await live(teacher, { op: "view" });
  student = joined.members.find((m) => m.name === "Ari F.").id;
  assert.equal(joined.members.length, 2);
  assert.equal(
    (await guest({ op: "state", hash: alice })).seat_state,
    "joined",
  );
  const duplicate = await guest({
    op: "claim",
    code,
    student_id: student,
    hash: otherDevice,
  });
  assert.ok(duplicate.issue);
  assert.ok(
    (await live(teacher, { op: "view" })).members.find((m) => m.id === student)
      .duplicate,
  );
  await assert.rejects(guest({ op: "state", hash: otherDevice }));
  await workspace(teacher, {
    op: "add_student",
    class_id: period,
    first_name: "Fin",
    initial: "Q",
  });
  const roster = await workspace(teacher, { op: "roster", class_id: period });
  await live(teacher, {
    op: "absent",
    student_id: roster.find((m) => m.first_name === "Fin").id,
  });
  await live(teacher, { op: "lock", value: true });
  await assert.rejects(guest({ op: "search", code, query: "Ar" }));
  await live(teacher, { op: "lock", value: false });
});
test("server-time scoring, immutable key, saved answers, private projection and release", async () => {
  await live(teacher, { op: "next", attempt: null });
  const r = await live(teacher, { op: "view" });
  assert.equal(r.question.prompt, draft.questions[0].prompt);
  assert.equal(r.present, 2);
  const child = await guest({ op: "state", hash: alice });
  assert.deepEqual(
    child.question,
    (await guest({ op: "state", hash: alice })).question,
  );
  for (const view of [child, await screen()]) {
    const s = JSON.stringify(view);
    for (const key of [
      "Private preparation",
      "Released explanation",
      "Teacher-authored",
      '"correct"',
      '"members"',
      '"projector"',
    ])
      assert.ok(!s.includes(key));
  }
  await live(teacher, { op: "pause", attempt: r.attempt });
  await assert.rejects(
    guest({ op: "answer", hash: alice, attempt: r.attempt, choices: [0] }),
  );
  await live(teacher, { op: "resume", attempt: r.attempt });
  await guest({ op: "answer", hash: alice, attempt: r.attempt, choices: [0] });
  await guest({ op: "answer", hash: alice, attempt: r.attempt, choices: [0] });
  assert.equal((await live(teacher, { op: "view" })).responses, 1);
  await db.query(
    "update compass.attempts set deadline=clock_timestamp()-interval '1 second' where id=$1",
    [r.attempt],
  ); // deterministic passage of the database deadline
  await assert.rejects(
    guest({ op: "answer", hash: bea, attempt: r.attempt, choices: [1] }),
  );
  const done = await live(teacher, { op: "view" });
  assert.equal(done.result.accuracy, 100);
  assert.equal(done.result.participation, 50);
  assert.equal(done.result.low_participation, true);
  assert.equal(done.result.recommendation, "Move On");
  assert.equal((await screen()).result, undefined);
  await live(teacher, { op: "release", attempt: r.attempt });
  const shown = await screen();
  assert.ok(shown.result.distribution[0].correct);
  assert.equal(shown.result.recommendation, null);
  for (const key of [
    "Ari",
    "Bea",
    "Private preparation",
    "Teacher-authored",
    "token_hash",
  ])
    assert.ok(!JSON.stringify(shown).includes(key));
});
test("repeat and skipped questions are independent attempts; finish saves every student result", async () => {
  let r = await live(teacher, { op: "view" });
  await live(teacher, { op: "repeat", attempt: r.attempt });
  r = await live(teacher, { op: "view" });
  assert.equal(r.ordinal, 2);
  assert.equal(r.responses, 0);
  await live(teacher, { op: "skip", attempt: r.attempt });
  for (let i = 1; i < 5; i++) {
    r = await live(teacher, { op: "view" });
    await live(teacher, { op: "next", attempt: r.attempt });
    r = await live(teacher, { op: "view" });
    if (i === 2) {
      await assert.rejects(
        guest({
          op: "answer",
          hash: alice,
          attempt: r.attempt,
          choices: [0, 0],
        }),
      );
      await guest({
        op: "answer",
        hash: alice,
        attempt: r.attempt,
        choices: [2, 0],
      });
    }
    if (i === 1)
      await guest({
        op: "answer",
        hash: bea,
        attempt: r.attempt,
        choices: [0],
      });
    await live(teacher, { op: "close", attempt: r.attempt });
  }
  await live(teacher, { op: "end" });
  const review = await live(teacher, { op: "view" });
  assert.equal(review.history.length, 6);
  assert.equal(
    review.history[0].students.find((u) => u.name === "Bea S.").status,
    "Unanswered",
  );
  assert.equal(
    review.history[0].students.find((u) => u.name === "Fin Q.").status,
    "Absent",
  );
  assert.equal(review.history[1].students[0].status, "Skipped");
  assert.equal(review.history[2].result.recommendation, "Reteach");
  assert.equal(review.history[3].result.accuracy, 100);
  assert.equal(review.history[5].result.recommendation, null);
  await assert.rejects(guest({ op: "state", hash: alice }));
  await assert.rejects(screen());
});
test("a fresh session permits scoped name search and a new supervised claim", async () => {
  const prev = code;
  room = (
    await workspace(teacher, {
      op: "open",
      class_id: period,
      version_id: version,
    })
  ).id;
  code = (await live(teacher, { op: "view" })).code;
  if (prev !== code) await assert.rejects(guest({ op: "lookup", code: prev }));
  assert.deepEqual(await guest({ op: "search", code, query: "" }), []);
  const hits = await guest({ op: "search", code, query: "Ar" });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].id, student);
  const newDevice = hash();
  await guest({ op: "claim", code, student_id: student, hash: newDevice });
  assert.equal((await guest({ op: "state", hash: newDevice })).name, "Ari F.");
  await live(teacher, { op: "reset", student_id: student });
  await assert.rejects(guest({ op: "state", hash: newDevice }));
  await workspace(admin, {
    op: "admin_status",
    id: teacher,
    status: "disabled",
  });
  await assert.rejects(live(teacher, { op: "view" }));
  await assert.rejects(guest({ op: "lookup", code }));
  await workspace(admin, {
    op: "admin_status",
    id: teacher,
    status: "approved",
  });
  await live(teacher, { op: "end" });
});
test("database roles deny direct table access, student procedures and admin records", async () => {
  for (const role of ["anon", "authenticated"]) {
    await assert.rejects(
      runRpc(db, "mc_guest", { op: "lookup", code }, role, teacher),
    );
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role " + role);
        await tx.query("select * from compass.responses");
      }),
    );
  }
  await assert.rejects(runRpc(db, "mc_workspace", { op: "dashboard" }, "anon"));
  assert.equal(
    (await workspace(admin, { op: "admin_list" })).teachers.length,
    3,
  );
  assert.ok(
    !JSON.stringify(await workspace(admin, { op: "admin_list" })).includes(
      "Ari F.",
    ),
  );
});

test("nested folders and question copies respect workspace ownership", async () => {
  const material = (who, p) =>
    runRpc(db, "mc_materials", p, "authenticated", who);
  const parent = await material(teacher, { op: "create", name: "Mathematics" });
  const child = await material(teacher, {
    op: "create",
    name: "Expressions",
    parent: parent.id,
  });
  await assert.rejects(
    material(teacher, { op: "move", id: parent.id, parent: child.id }),
  );
  await assert.rejects(
    material(other, { op: "file", id: assessment, parent: child.id }),
  );
  await material(teacher, { op: "file", id: assessment, parent: child.id });
  assert.equal(
    (await material(teacher, { op: "list" })).filing[0].folder_id,
    child.id,
  );
  assert.deepEqual((await material(other, { op: "list" })).folders, []);
  const target = await workspace(teacher, { op: "duplicate", id: assessment });
  await material(teacher, {
    op: "import_question",
    source: assessment,
    target: target.id,
    index: 1,
  });
  assert.equal(
    (await workspace(teacher, { op: "assessment", id: target.id })).draft
      .questions.length,
    6,
  );
});
test("reports include one student; class analytics and interventions remain private", async () => {
  const insight = (who, p) =>
    runRpc(db, "mc_insights", p, "authenticated", who);
  const report = await insight(teacher, {
    op: "report",
    class_id: period,
    student_id: student,
  });
  assert.equal(report.students.length, 1);
  assert.equal(report.students[0].id, student);
  assert.ok(report.rows.every((r) => r.student === student));
  assert.equal(report.header.class_name, "Morning seminar");
  assert.deepEqual(report.notes, []);
  assert.ok(!JSON.stringify(report).includes("Bea S."));
  await assert.rejects(
    insight(other, { op: "report", class_id: period, student_id: student }),
  );
  await assert.rejects(insight(teacher, { op: "report", class_id: period }));
  await insight(teacher, {
    op: "record",
    class_id: period,
    students: [student],
    name: "Follow-up",
    note: "Use a second representation.",
  });
  assert.equal(
    (await insight(teacher, { op: "summary", class_id: period })).notes.length,
    1,
  );
  assert.deepEqual(
    (
      await insight(teacher, {
        op: "report",
        class_id: period,
        student_id: student,
      })
    ).notes,
    [],
  );
  assert.deepEqual(
    (
      await insight(teacher, {
        op: "summary",
        class_id: period,
        from: "2099-01-01",
      })
    ).rows,
    [],
  );
});
test("PLC membership controls version copying, meeting notes and personal ownership", async () => {
  const plc = (who, p) => runRpc(db, "mc_plc", p, "authenticated", who);
  const group = (await plc(teacher, { op: "create", name: "Math rehearsal" }))
    .id;
  const own = await plc(teacher, { op: "list", group });
  await assert.rejects(plc(other, { op: "list", group }));
  await plc(other, { op: "join", code: own.invite });
  await assert.rejects(
    plc(other, { op: "minutes", group, content: { objective: "A" } }),
  );
  await plc(teacher, { op: "share", group, version });
  const visible = await plc(other, { op: "list", group });
  assert.equal(visible.shares.length, 1);
  assert.equal(visible.invite, null);
  assert.ok(!JSON.stringify(visible).includes("Ari F."));
  assert.equal((await plc(other, { op: "list" })).shares.length, 0);
  await assert.rejects(plc(other, { op: "copy", id: visible.shares[0].id }));
  const copy = await plc(other, {
    op: "copy",
    group,
    id: visible.shares[0].id,
  });
  const ownDraft = (await workspace(other, { op: "assessment", id: copy.id }))
    .draft;
  assert.equal(ownDraft.notes, "");
  assert.equal(ownDraft.questions[0].prompt, draft.questions[0].prompt);
  await plc(teacher, { op: "role", group, teacher: other, role: "editor" });
  await plc(other, {
    op: "minutes",
    group,
    content: {
      objective: "Use distribution",
      reteach: "Model the second term",
    },
  });
  assert.equal((await plc(teacher, { op: "list", group })).notes.length, 1);
  await plc(other, { op: "leave", group });
  await assert.rejects(plc(other, { op: "list", group }));
  assert.equal(
    (await workspace(other, { op: "assessment", id: copy.id })).id,
    copy.id,
  );
  await plc(teacher, { op: "share", version });
  assert.equal((await plc(other, { op: "list" })).shares.length, 1);
  await assert.rejects(runRpc(db, "mc_plc", { op: "list" }, "anon"));
});
test("exact threshold boundaries use responding students and the zero-response case", async () => {
  const source = (
    await db.query(
      "select s.class_id,a.id from compass.attempts a join compass.sessions s on s.id=a.session_id order by a.ordinal limit 1",
    )
  ).rows[0];
  await db.transaction(async (tx) => {
    const ins = await tx.query(
      "insert into compass.attempts(session_id,ordinal,question_index,deadline,closed) select session_id,99,0,now(),now() from compass.attempts where id=$1 returning id",
      [source.id],
    );
    const aid = ins.rows[0].id;
    const check = async () => {
      const r = await tx.query(
        "select compass.outcome(a,$2::jsonb) as d from compass.attempts a where a.id=$1",
        [aid, JSON.stringify({ ...draft, lower: 70, upper: 85 })],
      );
      return r.rows[0].d;
    };
    assert.equal((await check()).recommendation, null);
    const s = await tx.query(
      "insert into compass.students(class_id,first_name,initial) select $1,'Fixture '||i,'Z' from generate_series(1,20) i returning id",
      [source.class_id],
    );
    for (const [i, row] of s.rows.entries()) {
      await tx.query(
        "insert into compass.opportunities values($1,$2,'present')",
        [aid, row.id],
      );
      await tx.query(
        "insert into compass.responses(attempt_id,student_id,choices,correct) values($1,$2,array[0],$3)",
        [aid, row.id, i < 13],
      );
    }
    assert.equal((await check()).recommendation, "Reteach");
    for (const [i, action] of [
      [13, "Quick Check"],
      [14, "Quick Check"],
      [15, "Quick Check"],
      [16, "Move On"],
    ]) {
      await tx.query(
        "update compass.responses set correct=true where attempt_id=$1 and student_id=$2",
        [aid, s.rows[i].id],
      );
      assert.equal((await check()).recommendation, action);
    }
    await tx.rollback();
  });
});
