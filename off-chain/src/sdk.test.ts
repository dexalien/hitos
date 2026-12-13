import { describe, expect, it } from "vitest";

import { PREPROD, connectHitos, providerFromKey } from "./sdk.js";

// A provider that is never called: these tests only check wiring.
const offline = {
  fetchAddressUTxOs: async () => [],
  submitTx: async () => "",
} as never;

describe("SDK", () => {
  it("derives the live preprod address from the bundled validator", () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    expect(hitos.address).toBe(PREPROD.hitos.address);
    expect(hitos.policyId).toBe(PREPROD.hitos.policyId);
  });

  it("refuses to connect without a provider", () => {
    expect(() => connectHitos({ wallet: {} as never })).toThrow(/providerKey or a provider/);
  });

  it("picks the provider from the shape of the key", () => {
    expect(providerFromKey("preprodAbc").constructor.name).toBe("BlockfrostProvider");
    expect(providerFromKey("dmtr_abc").constructor.name).toBe("BlockfrostProvider");
    expect(providerFromKey("eyJhbGciOi.koios.token").constructor.name).toBe("KoiosProvider");
  });
});

describe("Both deployments", () => {
  it("rebuilds the first deployment's address next to the current one", () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    const v1 = hitos.deployments.find((d) => d.version === 1)!;
    expect(v1.policyId).toBe("c2167651fa4b47fc898994b949d3c56f40be05060f931734759b963e");
    expect(v1.address).toBe("addr_test1wrppvaj3lf950lyf3x2tjjwnc4h5p0s9qc8ex9e5wkdev0scklgak");
  });
});

describe("Opening", () => {
  it("refuses a last milestone below the output minimum, before touching the wallet", async () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    const k = "00".repeat(28);
    await expect(
      hitos.open({
        funder: k,
        executor: k,
        members: [k],
        threshold: 1,
        milestones: [{ amount: 2_000_000n, unlockAt: 1 }],
        expireAt: 2,
      }),
    ).rejects.toThrow(/at least 2.5 ADA/);
  });
});

describe("Opening checks", () => {
  const k = "00".repeat(28);
  const base = { funder: k, executor: k, members: [k], threshold: 1, expireAt: 10 };
  const hitos = () => connectHitos({ provider: offline, wallet: {} as never });
  it("refuses unordered dates and an unreachable threshold up front", async () => {
    await expect(
      hitos().open({ ...base, milestones: [{ amount: 3_000_000n, unlockAt: 5 }, { amount: 3_000_000n, unlockAt: 5 }] }),
    ).rejects.toThrow(/must unlock after/);
    await expect(
      hitos().open({ ...base, threshold: 2, milestones: [{ amount: 3_000_000n, unlockAt: 5 }] }),
    ).rejects.toThrow(/threshold/);
    await expect(
      hitos().open({ ...base, members: ["ab"], milestones: [{ amount: 3_000_000n, unlockAt: 5 }] }),
    ).rejects.toThrow(/28-byte/);
    await expect(
      hitos().open({ ...base, milestones: [{ amount: 1_000_000n, unlockAt: 5 }, { amount: 3_000_000n, unlockAt: 6 }] }),
    ).rejects.toThrow(/at least 1.5 ADA/);
    await expect(
      hitos().open({ ...base, milestones: [{ amount: 3_000_000n, unlockAt: 5 }] }),
    ).rejects.toThrow(/minutes after the last milestone/);
    const five = [0, 1, 2, 3, 4].map((i) => `0${i}`.repeat(28));
    await expect(
      hitos().open({ ...base, members: five, milestones: [{ amount: 2_600_000n, unlockAt: 5 }] }),
    ).rejects.toThrow(/at least 2.8 ADA/);
  });
});

describe("Second deployment", () => {
  it("rebuilds the approval-mode deployment's address from its compiled code", () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    const v2 = hitos.deployments.find((d) => d.version === 2)!;
    expect(v2.policyId).toBe("a7d595b48c7930d04b2d5659ddddf849eb7c65989c73c58f5d3f0e69");
    expect(v2.address).toBe("addr_test1wznat9d533unp5zt94t9nhwalpy7klr9nzw883v0t5lsu6gvydm3q");
  });
});

describe("Third deployment", () => {
  it("rebuilds the tagged-payout deployment's address from its compiled code", () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    const v3 = hitos.deployments.find((d) => d.version === 3)!;
    expect(v3.policyId).toBe("b1003d620e56522440bae6df87a73e74941d96a67950511edb409531");
    expect(v3.address).toBe("addr_test1wzcsq0tzpet9yfzqhtndlpa88e6fg8vk5eu4q5g7mdqf2vggy5ae7");
  });
});
