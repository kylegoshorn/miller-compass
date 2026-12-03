import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";

const signature = (value) => createHash("sha256").update(value).digest("hex");
const passwordHash = (password, salt) =>
  scryptSync(password, salt, 64).toString("hex");
export async function setupPractice(directory) {
  if (directory) await mkdir(directory, { recursive: true });
  const db = new PGlite(directory);
  await db.exec(
    `create table if not exists public.mc_local_migrations(name text primary key);`,
  );
  const initialized = await db.query(
    "select 1 from public.mc_local_migrations limit 1",
  );
  if (!initialized.rows.length) {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema realtime; create schema practice;
      create table auth.users(id uuid primary key default gen_random_uuid(),email text unique not null,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null);
      create function auth.uid() returns uuid stable language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table realtime.messages(id bigint, extension text); alter table realtime.messages enable row level security;
      create function realtime.topic() returns text stable language sql as $$select current_setting('realtime.topic',true)$$;
      create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$select null::void$$;
      create table practice.passwords(user_id uuid primary key references auth.users,salt text,hash text);
      create table practice.sessions(hash text primary key,user_id uuid references auth.users,expires timestamptz);
      create table practice.links(hash text primary key,user_id uuid references auth.users,kind text,expires timestamptz);
    `);
  }
  const folder = path.join(process.cwd(), "supabase", "migrations");
  for (const file of (await readdir(folder))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (
      (
        await db.query(
          "select 1 from public.mc_local_migrations where name=$1",
          [file],
        )
      ).rows.length
    )
      continue;
    const sql = await readFile(path.join(folder, file), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("insert into public.mc_local_migrations values($1)", [
        file,
      ]);
    });
  }
  if (!initialized.rows.length) {
    await db.query("insert into compass.domains values('school.test')");
    await db.query(
      "insert into compass.invites(email) values('admin@school.test'),('teacher@school.test'),('colleague@school.test')",
    );
    await register(db, {
      email: "admin@school.test",
      password: "Compass-Practice-26!",
      first_name: "Morgan",
      last_name: "Sample",
      department: "Practice administrator",
      grades: "",
    });
    await db.exec(
      "update auth.users set email_confirmed_at=now() where email='admin@school.test'; update compass.teachers set status='approved',is_admin=true where email='admin@school.test';",
    );
  }
  return db;
}
export async function register(db, form) {
  const salt = randomBytes(16).toString("hex");
  return db.transaction(async (tx) => {
    const data = {
      first_name: form.first_name,
      last_name: form.last_name,
      department: form.department,
      grades: form.grades || "",
    };
    const result = await tx.query(
      "insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id",
      [form.email.toLowerCase(), JSON.stringify(data)],
    );
    const uid = result.rows[0].id;
    await tx.query("insert into practice.passwords values($1,$2,$3)", [
      uid,
      salt,
      passwordHash(form.password, salt),
    ]);
    return issueLink(tx, uid, "verify");
  });
}
export async function issueLink(db, uid, kind) {
  const token = randomBytes(32).toString("hex");
  await db.query(
    "insert into practice.links values($1,$2,$3,now()+interval '15 minutes')",
    [signature(token), uid, kind],
  );
  return token;
}
export async function signIn(db, email, password) {
  const { rows } = await db.query(
    "select u.id,p.salt,p.hash,u.email_confirmed_at from auth.users u join practice.passwords p on p.user_id=u.id where u.email=$1",
    [email.toLowerCase()],
  );
  const u = rows[0];
  const attempt = passwordHash(password, u?.salt || "unknown-practice-user");
  if (
    !u ||
    !timingSafeEqual(Buffer.from(u.hash, "hex"), Buffer.from(attempt, "hex")) ||
    !u.email_confirmed_at
  )
    throw Error("Check the email, password and email verification.");
  return localSession(db, u.id);
}
export async function localSession(db, uid) {
  const token = randomBytes(32).toString("hex");
  await db.query(
    "insert into practice.sessions values($1,$2,now()+interval '8 hours')",
    [signature(token), uid],
  );
  return token;
}
export async function resolveUser(db, token) {
  return (
    await db.query(
      "select user_id from practice.sessions where hash=$1 and expires>now()",
      [signature(token)],
    )
  ).rows[0]?.user_id;
}
export async function finishLink(db, token, kind, password) {
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      "delete from practice.links where hash=$1 and kind=$2 and expires>now() returning user_id",
      [signature(token), kind],
    );
    if (!rows.length) throw Error("This link has expired.");
    if (kind === "verify")
      await tx.query(
        "update auth.users set email_confirmed_at=now() where id=$1",
        [rows[0].user_id],
      );
    else {
      const salt = randomBytes(16).toString("hex");
      await tx.query(
        "update practice.passwords set salt=$1,hash=$2 where user_id=$3",
        [salt, passwordHash(password, salt), rows[0].user_id],
      );
      await tx.query("delete from practice.sessions where user_id=$1", [
        rows[0].user_id,
      ]);
    }
  });
}
export async function runRpc(db, name, input, role, uid = "") {
  const names = [
    "mc_workspace",
    "mc_room",
    "mc_guest",
    "mc_screen",
    "mc_limit",
    "mc_insights",
    "mc_materials",
    "mc_plc",
    "mc_demo",
    "mc_profile",
    "mc_common",
  ];
  if (
    !names.includes(name) ||
    !["anon", "authenticated", "service_role"].includes(role)
  )
    throw Error("Unknown procedure.");
  return db.transaction(async (tx) => {
    await tx.exec("set local role " + role);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [uid]);
    const r = await tx.query(
      "select public." + name + "($1::jsonb) as result",
      [JSON.stringify(input)],
    );
    return r.rows[0].result;
  });
}
export async function logout(db, token) {
  await db.query("delete from practice.sessions where hash=$1", [
    signature(token),
  ]);
}
