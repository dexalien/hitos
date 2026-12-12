import { describe, expect, it } from "vitest";

import {
  Agreement,
  agreementFromDatum,
  agreementToData,
  threadTokenName,
} from "./hitos.js";
import { serializeData } from "@meshsdk/core";

const agreement: Agreement = {
  funder: "f0".repeat(28),
  executor: "e0".repeat(28),
  members: ["a1".repeat(28), "a2".repeat(28), "a3".repeat(28)],
  threshold: 2,
  milestones: [
    { amount: 10_000_000n, unlockAt: 1_000 },
    { amount: 20_000_000n, unlockAt: 2_000 },
  ],
  expireAt: 10_000,
  status: "Paused",
  requireApproval: true,
  nextApproved: false,
};

describe("Hitos off-chain", () => {
  it("derives the same thread-token name as the on-chain test vector", () => {
    expect(threadTokenName("5eed".repeat(16), 0)).toBe(
      "2a43923f8b3f6029267ab794cbecbc510b6f862c80ce3bbb7f81085fbca0ad7f",
    );
  });

  it("round-trips the agreement datum", () => {
    const cbor = serializeData(agreementToData(agreement));
    expect(agreementFromDatum(cbor)).toEqual(agreement);
  });
});
