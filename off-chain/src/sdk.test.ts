import { describe, expect, it } from "vitest";

import { withdrawWindow } from "./hitos.js";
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

describe("Fourth deployment", () => {
  it("rebuilds the ADA-only deployment's address from its compiled code", () => {
    const hitos = connectHitos({ provider: offline, wallet: {} as never });
    const v4 = hitos.deployments.find((d) => d.version === 4)!;
    expect(v4.policyId).toBe("b4e45251dacf722883b9e1395d7f5fe93adabb4234fad3bc29feefc5");
    expect(v4.address).toBe("addr_test1wz6wg5j3mt8hy2yrh8snjhtltl5n4k4mgg6045au98lwl3g6f6hcp");
    expect(hitos.deployments.map((d) => d.version)).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("Mainnet", () => {
  it("serves the current validator only, at a mainnet address", () => {
    const hitos = connectHitos({
      provider: offline,
      wallet: {} as never,
      deployment: {
        ...PREPROD,
        network: "mainnet",
        hitos: { ...PREPROD.hitos, address: "addr1w9xrcgwus3h95epplz4lkfu03fqxg9rnpmktqx8phq3pj4s8358jy" },
      },
    });
    expect(hitos.deployments.map((d) => d.version)).toEqual([5]);
    expect(hitos.address.startsWith("addr1")).toBe(true);
    expect(providerFromKey("mainnetAbc", "mainnet").constructor.name).toBe("BlockfrostProvider");
  });
});

describe("Withdrawal window", () => {
  const MIN = 60_000;
  it("ends two minutes out, and never past the expiry", () => {
    expect(withdrawWindow({ now: 0, expireAt: 60 * MIN, version: 5 }).until).toBe(2 * MIN);
    expect(withdrawWindow({ now: 0, expireAt: MIN, version: 5 }).until).toBe(MIN);
    expect(withdrawWindow({ now: 0, expireAt: 60 * MIN, version: 4, validForMs: 5 * MIN }).until).toBe(5 * MIN);
  });
  it("refuses at or past the expiry from v4 on, and leaves earlier deployments to their own rule", () => {
    expect(() => withdrawWindow({ now: MIN, expireAt: MIN, version: 5 })).toThrow(/expired/);
    expect(() => withdrawWindow({ now: 2 * MIN, expireAt: MIN, version: 4 })).toThrow(/expired/);
    expect(withdrawWindow({ now: 2 * MIN, expireAt: MIN, version: 3 }).until).toBe(4 * MIN);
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
