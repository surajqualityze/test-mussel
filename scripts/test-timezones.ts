// Runs the business-rule and demo-seed tests in a child process per machine time zone, to show
// the mock rules don't depend on the computer's zone (C-52). Usage: pnpm test:tz
import { spawnSync } from "node:child_process";

const zones = ["America/Los_Angeles", "Pacific/Kiritimati", "UTC", "Asia/Kolkata"];
let failed = false;
for (const zone of zones) {
  console.log(`\n=== machine time zone: ${zone}`);
  const run = spawnSync("pnpm", ["vitest", "run", "tests/unit/rules", "tests/unit/demo", "tests/unit/services", "tests/contracts"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, MH_TEST_TZ: zone },
  });
  if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
