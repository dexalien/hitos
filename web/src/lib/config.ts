import deployment from "../../../deployments/preprod.json";

export const site = {
  name: "Hitos",
  repo: "https://github.com/dexalien/hitos",
  explorer: "https://preprod.cardanoscan.io",
};

export type SettingsDeployment = { policyId: string; tokenName: string; address: string };
export type HitosDeployment = { scriptHash: string; address: string; policyId: string };

type Deployment = {
  network: string;
  settings: SettingsDeployment | null;
  hitos: HitosDeployment | null;
  transactions: Record<string, string>;
  agent?: { address: string; keyHash: string };
};

export const preprod = deployment as Deployment;
/** Key hashes of known executor agents (see off-chain/src/agent.ts). */
export const agentKeys: string[] = (deployment as Deployment).agent ? [(deployment as Deployment).agent!.keyHash] : [];

export const isDeployed = preprod.settings !== null && preprod.hitos !== null;

/** Tested facts shown on the landing ribbon; kept in sync with `just test`. */
export const facts = { onChainChecks: 30, e2eBranches: 8, actions: 6 };

export const explorer = {
  tx: (hash: string) => `${site.explorer}/transaction/${hash}`,
  address: (addr: string) => `${site.explorer}/address/${addr}`,
  policy: (id: string) => `${site.explorer}/tokenPolicy/${id}`,
};

/**
 * The demo committee: three accounts of one test wallet, so one person can sign every role.
 * An agreement whose whole committee is these keys is labelled as a demo; one with any other
 * member has a real person on it.
 */
export const demoKeys: readonly string[] = [
  "33b1dbb16d7a855b56cc14c8ac206bce667a0762769f85ea4b4139ef",
  "c0a6d3ef8ee6c04a93ca947aa754a4fd8d1779459b6d41513d22c482",
  "805dc3ec08f100ae34a11492f7f52bf432dbae4188f61a1f6e856aed",
];
