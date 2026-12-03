import { spawn } from "node:child_process";
import path from "node:path";
if (process.env.VERCEL || process.env.COMPASS_MODE === "hosted")
  throw Error("The rehearsal runs on a local machine only.");
const child = spawn(
  process.execPath,
  [
    path.resolve("node_modules/next/dist/bin/next"),
    process.argv.includes("--built") ? "start" : "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    process.env.PORT || "3000",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      COMPASS_MODE: "practice",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
