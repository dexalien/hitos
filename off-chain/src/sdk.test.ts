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
