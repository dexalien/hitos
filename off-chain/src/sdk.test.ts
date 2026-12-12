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
