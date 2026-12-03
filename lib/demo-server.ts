import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { rpc, rate, Notice, cookieSettings } from "./server";
import {
  newPlayground,
  presentDemo,
  changeDemo,
  type Playground,
} from "./demo-room";
const body = z
  .object({
    op: z.enum([
      "open",
      "view",
      "claim",
      "answer",
      "approve",
      "reject",
      "resetSeat",
      "absent",
      "lock",
      "next",
      "close",
      "release",
      "finish",
      "reset",
      "again",
    ]),
    code: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
    id: z.number().int().min(0).max(23).optional(),
    index: z.number().int().min(-1).max(4).optional(),
    round: z.number().int().min(1).optional(),
    picks: z.array(z.number().int().min(0).max(7)).max(8).optional(),
  })
  .strict();
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
type Stored = {
  code: string;
  expires: string;
  revision: number;
  now: number;
  state: Playground;
  conflict?: boolean;
};
export async function demoRequest(req: NextRequest, input: unknown) {
  const p = body.parse(input);
  const jar = await cookies();
  let device = jar.get("mc-demo-device")?.value;
  if (!device) {
    device = randomBytes(32).toString("hex");
    jar.set("mc-demo-device", device, cookieSettings(req, 2700));
  }
  const deviceKey = hash(device);
  const record = (payload: Record<string, unknown>) =>
    rpc(req, "mc_demo", payload) as Promise<Stored>;
  async function create(roster?: Playground) {
    await rate(req, "demo-open", 6);
    const owner = randomBytes(32).toString("hex"),
      state = newPlayground(hash(owner));
    if (roster) {
      state.round = roster.round + 1;
      state.seats = roster.seats
        .filter((v) => v.state !== "pending")
        .map((v) => ({ alias: v.alias, state: "waiting" }));
    }
    const room = await record({ method: "create", state });
    jar.set("mc-demo-owner-" + room.code, owner, cookieSettings(req, 2700));
    return presentDemo(
      room.state,
      room.code,
      room.expires,
      room.now,
      true,
      deviceKey,
    );
  }
  if (p.op === "open") return create();
  if (!p.code)
    throw new Notice("Enter the six-digit faculty demonstration code.");
  await rate(req, "demo-network", 1600);
  await rate(req, "demo-device", p.op === "claim" ? 12 : 90, deviceKey);
  const owner = jar.get("mc-demo-owner-" + p.code)?.value;
  for (let i = 0; i < 7; i++) {
    const r = await record({ method: "read", code: p.code });
    const host =
      !!owner &&
      timingSafeEqual(
        Buffer.from(r.state.host, "hex"),
        Buffer.from(hash(owner), "hex"),
      );
    const self = r.state.seats.find((v) => v.key === deviceKey);
    let op: string = p.op;
    if (
      op === "view" &&
      self &&
      r.now - (self.last || 0) > 35000 &&
      r.state.phase !== "review"
    )
      op = "heartbeat";
    if (op === "view")
      return presentDemo(r.state, r.code, r.expires, r.now, host, deviceKey);
    if (op === "again") {
      if (!host || r.state.phase !== "review")
        throw new Notice("Finish your demonstration first.", 403);
      return create(r.state);
    }
    if (op === "reset") {
      if (!host)
        throw new Notice("Only the presenter can reset this room.", 403);
      const result = await record({
        method: "reset",
        code: r.code,
        revision: r.revision,
      });
      if (result.conflict) continue;
      jar.delete("mc-demo-owner-" + r.code);
      return { reset: true };
    }
    let warning: string | undefined;
    try {
      warning = changeDemo(r.state, op, p, host, deviceKey, r.now);
    } catch (error) {
      throw new Notice((error as Error).message, 400);
    }
    const saved = await record({
      method: op === "answer" ? "answer" : "save",
      code: r.code,
      revision: r.revision,
      state: r.state,
    });
    if (saved.conflict) continue;
    if (warning) throw new Notice(warning, 409);
    return presentDemo(
      saved.state,
      saved.code,
      saved.expires,
      saved.now,
      host,
      deviceKey,
    );
  }
  throw new Notice("The room is busy. Try again.", 409);
}
