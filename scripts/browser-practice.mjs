import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
const dir = await mkdtemp(path.join(tmpdir(), "miller-browser-"));
const child = spawn(process.execPath, ["scripts/practice.mjs", "--built"], {
  env: { ...process.env, MC_PRACTICE_DIR: dir },
  stdio: "inherit",
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", async (code) => {
  await rm(dir, { recursive: true, force: true });
  process.exit(code ?? 0);
});
