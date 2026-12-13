import { execFileSync } from "node:child_process";

// The tests import the validators from a generated module; rebuild it from the
// committed blueprint first, so `npx vitest` works without the npm pre-hook.
export default function setup() {
  execFileSync(process.execPath, ["scripts/bundle-blueprint.mjs"], { stdio: "ignore" });
}
