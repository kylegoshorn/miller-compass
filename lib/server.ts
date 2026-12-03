import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomBytes } from "node:crypto";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { NextRequest } from "next/server";
import { z } from "zod";

type Payload = Record<string, unknown>;
const globals = globalThis as typeof globalThis & {
  mcPractice?: Promise<PGlite>;
};
const localHost = (host: string) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(host);
export function practice(req: NextRequest) {
  return (
    process.env.COMPASS_MODE === "practice" &&
    !process.env.VERCEL &&
    localHost(new URL(req.url).hostname) &&
    localHost((req.headers.get("host") || "").replace(/:\d+$/, ""))
  );
}
export async function database() {
  const { setupPractice } = await import("../scripts/practice-db.mjs");
  globals.mcPractice ??= setupPractice(
    process.env.MC_PRACTICE_DIR || path.join(process.cwd(), ".practice"),
  );
  return globals.mcPractice;
}
export class Notice extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function origin(req: NextRequest) {
  if (practice(req)) return "http://" + req.headers.get("host");
  const canonical = process.env.COMPASS_ORIGIN;
  if (
    !canonical ||
    !canonical.startsWith("https://") ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    !process.env.COMPASS_GATEWAY_KEY ||
    !process.env.COMPASS_RATE_SECRET
  )
    throw new Notice(
      "This development workspace has not been connected yet.",
      503,
    );
  return new URL(canonical).origin;
}
export function verifyOrigin(req: NextRequest) {
  if (req.headers.get("origin") !== origin(req))
    throw new Notice("Open Miller Compass directly to continue.", 403);
}
export function cookieSettings(req: NextRequest, maxAge: number) {
  return {
    httpOnly: true,
    secure: !practice(req),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
export const hostedTeacher = async () => {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (list) => {
          for (const { name, value, options } of list)
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              secure: true,
              sameSite: "lax",
            });
        },
      },
    },
  );
};
const gateway = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: {
        headers: { "x-compass-gateway": process.env.COMPASS_GATEWAY_KEY! },
      },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
function safeError(err: { message: string; code?: string }) {
  if (err.code === "P0001")
    return new Notice(
      err.message.replace(/\bassessment\b/g, "CFU"),
      /approval required|sign-in required|Administrator access required|Approved teacher/.test(
        err.message,
      )
        ? 403
        : 400,
    );
  if (err.code === "P0002" || err.code === "42501")
    return new Notice("This item is unavailable in your workspace.", 403);
  if (err.code === "23505") return new Notice("That item already exists.", 409);
  if (err.code?.startsWith("23") || err.code?.startsWith("22"))
    return new Notice("Check the fields and try again.");
  return new Notice("The request could not be completed. Try again.", 500);
}
export async function rpc(
  req: NextRequest,
  name: string,
  p: Payload,
  teacher = false,
) {
  if (practice(req)) {
    const { resolveUser, runRpc } = await import("../scripts/practice-db.mjs");
    const db = await database();
    const uid = teacher
      ? await resolveUser(db, req.cookies.get("mc-practice")?.value || "")
      : undefined;
    if (teacher && !uid) throw new Notice("Sign in to your workspace.", 401);
    try {
      return await runRpc(
        db,
        name,
        p,
        teacher ? "authenticated" : "service_role",
        uid,
      );
    } catch (error) {
      throw safeError(error as { code: string; message: string });
    }
  }
  const client = teacher ? await hostedTeacher() : gateway();
  if (teacher) {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      throw new Notice("Sign in to your workspace.", 401);
  }
  const { data, error } = await client.rpc(teacher ? name : "mc_gateway", {
    p: teacher ? p : { operation: name, data: p },
  });
  if (error) throw safeError(error);
  return data;
}
export async function rate(
  req: NextRequest,
  area: string,
  limit: number,
  device = "",
) {
  const secret = practice(req)
    ? "local-isolated-rehearsal"
    : process.env.COMPASS_RATE_SECRET!;
  const address = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    : "local";
  const bucket = createHmac("sha256", secret)
    .update(area + "|" + (address || "shared") + "|" + device)
    .digest("hex");
  if (!(await rpc(req, "mc_limit", { bucket, limit })))
    throw new Notice("Please wait a minute and try again.", 429);
}
const mail = z
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
const password = z.string().min(12).max(128);
export async function auth(req: NextRequest, p: Payload) {
  const op = p.op;
  const jar = await cookies();
  const local = practice(req);
  if (op === "mode") return { practice: local };
  if (op === "signout") {
    if (local) {
      const { logout } = await import("../scripts/practice-db.mjs");
      await logout(await database(), jar.get("mc-practice")?.value || "");
      jar.delete("mc-practice");
    } else {
      const client = await hostedTeacher();
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw new Notice("Please retry signing out.");
    }
    return { ok: true };
  }
  await rate(req, "auth", 30);
  if (op === "google") {
    if (local)
      throw new Notice("Use the fictional email sign-in in local practice.");
    const client = await hostedTeacher();
    const { data: settings } = await fetch(
      process.env.NEXT_PUBLIC_SUPABASE_URL! + "/auth/v1/settings",
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
        cache: "no-store",
      },
    ).then(async (r) => ({ data: r.ok ? await r.json() : null }));
    if (settings?.external?.google !== true)
      throw new Notice(
        "Google sign-in is awaiting school setup. You can sign in with your school email and password.",
        503,
      );
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: origin(req) + "/auth/callback",
        scopes: "openid email profile",
        skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data.url)
      throw new Notice(
        "Google sign-in is unavailable. Use your school email and password.",
      );
    return { url: data.url };
  }
  if (op === "register") {
    const form = z
      .object({
        first_name: z.string().trim().min(1).max(60),
        last_name: z.string().trim().min(1).max(60),
        email: mail,
        password,
        department: z.string().trim().min(1).max(100),
        grades: z.string().max(80).default(""),
      })
      .parse(p);
    if (local) {
      const { register } = await import("../scripts/practice-db.mjs");
      try {
        return {
          practice_link:
            "/confirm?type=signup&token_hash=" +
            (await register(await database(), form)),
        };
      } catch {
        throw new Notice(
          "Check that this address has a staff invitation and has not registered already.",
        );
      }
    }
    const { email, password: pw, ...meta } = form;
    const client = await hostedTeacher();
    const { error } = await client.auth.signUp({
      email,
      password: pw,
      options: { data: meta, emailRedirectTo: origin(req) + "/confirm" },
    });
    if (error)
      throw new Notice("Check your invitation and password, then try again.");
    return { ok: true };
  }
  if (op === "signin") {
    const { email, password: pw } = z
      .object({ email: mail, password: z.string().min(1).max(128) })
      .parse(p);
    if (local) {
      const { signIn } = await import("../scripts/practice-db.mjs");
      try {
        jar.set(
          "mc-practice",
          await signIn(await database(), email, pw),
          cookieSettings(req, 28800),
        );
      } catch {
        throw new Notice(
          "Check your email, password and email verification.",
          401,
        );
      }
    } else {
      const client = await hostedTeacher();
      const { error } = await client.auth.signInWithPassword({
        email,
        password: pw,
      });
      if (error)
        throw new Notice(
          "Check your email, password and email verification.",
          401,
        );
    }
    return { ok: true };
  }
  if (op === "forgot") {
    const email = mail.parse(p.email);
    if (local) {
      const db = await database();
      const { rows } = await db.query<{ id: string }>(
        "select id from auth.users where email=$1",
        [email],
      );
      if (rows[0]) {
        const { issueLink } = await import("../scripts/practice-db.mjs");
        return {
          practice_link:
            "/confirm?type=recovery&token_hash=" +
            (await issueLink(db, rows[0].id, "recovery")),
        };
      }
    } else {
      const client = await hostedTeacher();
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: origin(req) + "/recover",
      });
    }
    return { ok: true };
  }
  if (op === "confirm") {
    const { token_hash, code, type } = z
      .object({
        token_hash: z.string().min(16).max(512).nullish(),
        code: z.string().min(16).max(2048).nullish(),
        type: z.enum(["signup", "email", "recovery"]),
      })
      .parse(p);
    if (Boolean(token_hash) === Boolean(code))
      throw new Notice("Open a valid verification or recovery email.");
    const pw = type === "recovery" ? password.parse(p.password) : undefined;
    if (local) {
      if (!token_hash) throw new Notice("Use the local practice link.");
      const { finishLink } = await import("../scripts/practice-db.mjs");
      try {
        await finishLink(
          await database(),
          token_hash,
          type === "recovery" ? "recovery" : "verify",
          pw,
        );
      } catch {
        throw new Notice("This link is invalid or has expired.");
      }
    } else {
      const client = await hostedTeacher();
      const { error } = code
        ? await client.auth.exchangeCodeForSession(code)
        : await client.auth.verifyOtp({ type, token_hash: token_hash! });
      if (error) throw new Notice("This link is invalid or has expired.");
      if (pw) {
        const { error: update } = await client.auth.updateUser({
          password: pw,
        });
        if (update)
          throw new Notice("Request a new recovery link and try again.");
      }
    }
    return { ok: true };
  }
  throw new Notice("Unknown account action.");
}
export async function guest(req: NextRequest, p: Payload) {
  const jar = await cookies();
  const op = String(p.op);
  const code = String(p.code ?? jar.get("mc-room")?.value ?? "");
  const join = ["lookup", "search", "register", "claim"].includes(op);
  if (join && !/^\d{6}$/.test(code))
    throw new Notice("Enter the six-digit code from your teacher.");
  let token = jar.get("mc-seat")?.value;
  if (op === "lookup") {
    await rate(req, "code-lookups", 180);
    const data = await rpc(req, "mc_guest", { op, code });
    if (!token || jar.get("mc-room")?.value !== code) {
      token = randomBytes(32).toString("hex");
      jar.set("mc-seat", token, cookieSettings(req, 14400));
      jar.set("mc-room", code, cookieSettings(req, 14400));
    }
    return data;
  }
  if (!token || jar.get("mc-room")?.value !== code)
    throw new Notice("Enter the session code to join.", 401);
  if (!["state", "search", "claim", "register", "answer"].includes(op))
    throw new Notice("Unknown student action.");
  if (op === "search" || op === "register" || op === "claim") {
    await rate(req, op, op === "search" ? 30 : 8, token);
    await rate(req, "room-admissions-" + code, op === "search" ? 700 : 280);
  } else if (op === "answer") await rate(req, "responses", 50, token);
  return rpc(req, "mc_guest", {
    ...p,
    code,
    hash: createHash("sha256").update(token).digest("hex"),
  });
}
export async function realtimeToken(req: NextRequest) {
  if (practice(req)) return { token: null };
  const client = await hostedTeacher();
  const { data } = await client.auth.getUser();
  if (!data.user) throw new Notice("Sign in to your workspace.", 401);
  await rpc(req, "mc_workspace", { op: "dashboard" }, true);
  return { token: (await client.auth.getSession()).data.session?.access_token };
}
