import { defineConfig } from "vitest/config";

// The devnet integration tests each fund their wallets from the same faucet;
// run the test files one at a time so those top-ups never collide.
export default defineConfig({
  test: {
    fileParallelism: false,
    // Rebuilds the generated validators module, so `npx vitest` works on its own.
    globalSetup: ["./vitest.setup.ts"],
  },
});
