import { NextRequest, NextResponse } from "next/server";
import { demoRequest } from "@/lib/demo-server";
import { ZodError } from "zod";
import {
  auth,
  guest,
  Notice,
  practice,
  rate,
  realtimeToken,
  rpc,
  verifyOrigin,
} from "@/lib/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ area: string }> },
) {
  const reply = (value: unknown, status = 200) =>
    NextResponse.json(value, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    const { area } = await context.params;
    if (area === "mode") return reply({ practice: practice(req) });
    verifyOrigin(req);
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      throw new Notice("Use a JSON request.", 415);
    if (Number(req.headers.get("content-length") || 0) > 240000)
      throw new Notice("The request is too large.", 413);
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 240000)
      throw new Notice("The request is too large.", 413);
    let p;
    try {
      p = JSON.parse(raw);
    } catch {
      throw new Notice("Invalid request.");
    }
    if (!p || Array.isArray(p) || typeof p !== "object")
      throw new Notice("Invalid request.");
    if (area === "demo") return reply(await demoRequest(req, p));
    if (area === "auth") return reply(await auth(req, p));
    if (area === "guest") return reply(await guest(req, p));
    if (area === "screen") {
      if (typeof p.token !== "string" || !/^[a-f\d-]{36}$/i.test(p.token))
        throw new Notice("Open the projector from the teacher lobby.");
      return reply(await rpc(req, "mc_screen", { token: p.token }));
    }
    if (area === "realtime") return reply(await realtimeToken(req));
    const procedures: Record<string, string> = {
      workspace: "mc_workspace",
      room: "mc_room",
      insights: "mc_insights",
      materials: "mc_materials",
      plc: "mc_plc",
      profile: "mc_profile",
      common: "mc_common",
    };
    if (Object.hasOwn(procedures, area)) {
      if (
        ![
          "me",
          "dashboard",
          "view",
          "roster",
          "assessment",
          "admin_list",
          "summary",
        ].includes(p.op)
      )
        await rate(
          req,
          "teacher-writes",
          180,
          req.cookies.get("mc-practice")?.value || "",
        );
      return reply(await rpc(req, procedures[area], p, true));
    }
    throw new Notice("Page unavailable.", 404);
  } catch (err) {
    if (err instanceof ZodError)
      return reply(
        { error: "Check the fields. Passwords must be 12–128 characters." },
        400,
      );
    if (err instanceof Notice) return reply({ error: err.message }, err.status);
    return reply(
      { error: "Unable to complete the request. Please try again." },
      500,
    );
  }
}
