import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { setupPractice, runRpc } from "../scripts/practice-db.mjs";
let db;
before(async () => {
  db = await setupPractice();
});
after(async () => {
  await db.close();
});
const asTeacher = (id, fn, p) => runRpc(db, fn, p, "authenticated", id);
async function newTeacher(email, metadata, verified = true) {
  await db.query("insert into compass.invites(email) values($1)", [email]);
  return (
    await db.query(
      "insert into auth.users(email,raw_user_meta_data,email_confirmed_at) values($1,$2,case when $3::boolean then now() end) returning id",
      [email, JSON.stringify(metadata), verified],
    )
  ).rows[0].id;
}
test("a school Google profile has one pending workspace and requires verified email, completed details and approval", async () => {
  const email = "google-example@school.test",
    meta = { full_name: "Rowan Example", is_admin: true, status: "approved" };
  const id = await newTeacher(email, meta, false);
  await assert.rejects(asTeacher(id, "mc_workspace", { op: "me" }));
  await assert.rejects(
    asTeacher(id, "mc_profile", {
      first_name: "Rowan",
      last_name: "Example",
      department: "Mathematics",
    }),
  );
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [
    id,
  ]);
  const me = await asTeacher(id, "mc_workspace", { op: "me" });
  assert.equal(me.first_name, "Rowan");
  assert.equal(me.last_name, "Example");
  assert.equal(me.email, email);
  assert.equal(me.status, "pending");
  assert.equal(me.is_admin, false);
  assert.equal(me.profile_complete, false);
  await assert.rejects(asTeacher(id, "mc_workspace", { op: "dashboard" }));
  const {
    rows: [admin],
  } = await db.query("select id from compass.teachers where is_admin");
  await assert.rejects(
    asTeacher(admin.id, "mc_workspace", {
      op: "admin_status",
      id,
      status: "approved",
    }),
  );
  await asTeacher(id, "mc_profile", {
    first_name: "Rowan",
    last_name: "Example",
    department: "Mathematics",
    grades: "7",
  });
  await asTeacher(admin.id, "mc_workspace", {
    op: "admin_status",
    id,
    status: "approved",
  });
  assert.equal(
    (await asTeacher(id, "mc_workspace", { op: "dashboard" })).me.id,
    id,
  );
  await db.query("update auth.users set raw_user_meta_data=$2 where id=$1", [
    id,
    JSON.stringify({ given_name: "Rowan", family_name: "Example" }),
  ]);
  assert.equal(
    (
      await db.query(
        "select count(*)::int as n from compass.teachers where email=$1",
        [email],
      )
    ).rows[0].n,
    1,
  );
});
test("opt-in PLC reports require comparable content, membership and three teachers with adequately sized classrooms", async () => {
  const rosterSize = 5;
  const ids = [];
  for (let i = 0; i < 3; i++) {
    const id = await newTeacher("plc-" + i + "@school.test", {
      first_name: "Sample",
      last_name: "Colleague",
      department: "Math",
    });
    await db.query(
      "update compass.teachers set status='approved' where id=$1",
      [id],
    );
    ids.push(id);
  }
  const [owner] = ids;
  const { id: group } = await asTeacher(owner, "mc_plc", {
    op: "create",
    name: "Example faculty",
  });
  const { invite } = await asTeacher(owner, "mc_plc", { op: "list", group });
  for (const id of ids.slice(1))
    await asTeacher(id, "mc_plc", { op: "join", code: invite });
  const draft = {
    title: "Common check",
    unit: "Algebra",
    lesson: "Equivalent expressions",
    standard: "Distribution",
    questions: [
      {
        kind: "choice",
        prompt: "What is 3 × 4?",
        options: [{ text: "12" }, { text: "7" }],
        correct: [0],
        seconds: 20,
        shuffle: false,
        explanation: "",
      },
    ],
  };
  const original = await asTeacher(owner, "mc_workspace", {
    op: "publish",
    draft,
  });
  await asTeacher(owner, "mc_plc", {
    op: "share",
    group,
    version: original.version,
  });
  const {
    shares: [shared],
  } = await asTeacher(owner, "mc_plc", { op: "list", group });
  const share = shared.id;
  const sessions = [];
  for (const [index, id] of ids.entries()) {
    const year = await asTeacher(id, "mc_workspace", {
      op: "year",
      name: "Practice year",
    });
    const c = await asTeacher(id, "mc_workspace", {
      op: "class",
      year_id: year.id,
      name: "Sample math",
    });
    let version = original.version;
    if (index) {
      const copy = await asTeacher(id, "mc_plc", {
        op: "copy",
        group,
        id: share,
      });
      const a = await asTeacher(id, "mc_workspace", {
        op: "assessment",
        id: copy.id,
      });
      version = (
        await asTeacher(id, "mc_workspace", {
          op: "publish",
          id: a.id,
          updated_at: a.updated_at,
          draft: a.draft,
        })
      ).version;
    }
    const { id: sid } = await asTeacher(id, "mc_workspace", {
      op: "open",
      class_id: c.id,
      version_id: version,
    });
    sessions.push(sid);
    const {
      rows: [attempt],
    } = await db.query(
      "insert into compass.attempts(session_id,ordinal,question_index,deadline,closed) values($1,1,0,now(),now()) returning id",
      [sid],
    );
    for (let k = 0; k < rosterSize; k++) {
      const {
        rows: [student],
      } = await db.query(
        "insert into compass.students(class_id,first_name,initial) values($1,$2,'F') returning id",
        [c.id, "Fixture " + k],
      );
      await db.query(
        "insert into compass.opportunities values($1,$2,'present')",
        [attempt.id, student.id],
      );
      await db.query(
        "insert into compass.responses(attempt_id,student_id,choices,correct) values($1,$2,array[0],$3)",
        [attempt.id, student.id, k !== 0],
      );
    }
    await db.query("update compass.sessions set ended=now() where id=$1", [
      sid,
    ]);
    if (index < 2)
      assert.deepEqual(
        (await asTeacher(id, "mc_common", { op: "summary", share })).questions,
        [],
      );
    await asTeacher(id, "mc_common", { op: "include", session: sid, share });
  }
  const report = await asTeacher(owner, "mc_common", { op: "summary", share });
  assert.deepEqual(report.questions, [
    {
      index: 0,
      classes: 3,
      teachers: 3,
      answers: 15,
      correct: 12,
      present: 15,
    },
  ]);
  await assert.rejects(
    asTeacher(ids[1], "mc_common", {
      op: "include",
      session: sessions[0],
      share,
    }),
  );
  await asTeacher(ids[2], "mc_common", {
    op: "withdraw",
    session: sessions[2],
    share,
  });
  assert.deepEqual(
    (await asTeacher(owner, "mc_common", { op: "summary", share })).questions,
    [],
  );
});
test("demo expiry, atomic versions, and closed deadlines are enforced by the database", async () => {
  const demo = (p) => runRpc(db, "mc_demo", p, "service_role");
  const initial = { phase: "question", deadline: 1 };
  const room = await demo({ method: "create", state: initial });
  await assert.rejects(
    demo({ method: "answer", code: room.code, revision: 0, state: initial }),
  );
  const fresh = await demo({
    method: "save",
    code: room.code,
    revision: 0,
    state: initial,
  });
  assert.equal(fresh.revision, 1);
  assert.deepEqual(
    await demo({
      method: "save",
      code: room.code,
      revision: 0,
      state: initial,
    }),
    { conflict: true },
  );
  await db.query(
    "update compass_demo.rooms set expires=now()-interval '1 second' where code=$1",
    [room.code],
  );
  await assert.rejects(demo({ method: "read", code: room.code }));
  await assert.rejects(
    runRpc(db, "mc_demo", { method: "read", code: room.code }, "anon"),
  );
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      await tx.query("select public.mc_gateway($1)", [
        JSON.stringify({
          operation: "mc_demo",
          data: { method: "read", code: room.code },
        }),
      ]);
    }),
  );
});

test("the one-time administrator invitation activates only after the exact mailbox is verified", async () => {
  const email = "first-admin@school.test";
  await db.query("insert into compass.invites(email) values($1)", [email]);
  await db.query("insert into compass.first_admin(invited_email) values($1)", [
    email,
  ]);
  const {
    rows: [person],
  } = await db.query(
    "insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id",
    [
      email,
      JSON.stringify({
        first_name: "Jamie",
        last_name: "Sample",
        department: "Math",
      }),
    ],
  );
  const info = async () =>
    (
      await db.query(
        "select status,is_admin from compass.teachers where id=$1",
        [person.id],
      )
    ).rows[0];
  assert.deepEqual(await info(), { status: "pending", is_admin: false });
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [
    person.id,
  ]);
  assert.deepEqual(await info(), { status: "approved", is_admin: true });
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [
    person.id,
  ]);
  const audit = await db.query(
    "select count(*)::int as n from compass.audit where target=$1 and action='verified_first_administrator'",
    [person.id],
  );
  assert.equal(audit.rows[0].n, 1);
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select * from compass.first_admin");
    }),
  );
});
