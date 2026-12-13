import deployment from "../../../deployments/preprod.json";
import deploymentV2 from "../../../deployments/preprod-v2.json";
import deploymentV3 from "../../../deployments/preprod-v3.json";
import deploymentV4 from "../../../deployments/preprod-v4.json";
import deploymentV5 from "../../../deployments/preprod-v5.json";

export const site = {
  name: "Hitos",
  repo: "https://github.com/dexalien/hitos",
  x: "https://x.com/hitos_2026",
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

/** The first deployment: agreements opened there keep working. */
const v1 = deployment as Deployment;
/** The second deployment, which added approval mode. */
export const preprodV2 = deploymentV2 as Deployment;
/** The third deployment, which tagged payouts and refunded the whole value. */
export const preprodV3 = deploymentV3 as Deployment;
/** The fourth deployment: only ADA, and withdrawals close at expiry. */
export const preprodV4 = deploymentV4 as Deployment;
/** The current deployment (an agreement holds exactly what is owed): new agreements open here. */
export const preprodV5 = deploymentV5 as Deployment;
/** Settings, agent and recorded transactions come from the first deployment; `hitos` is the current one. */
export const preprod: Deployment = { ...v1, hitos: preprodV5.hitos ?? v1.hitos };
export type Version = 1 | 2 | 3 | 4 | 5;
/** Every Hitos deployment that can hold agreements, current first. */
export const hitosDeployments: { version: Version; hitos: HitosDeployment }[] = [
  ...(preprodV5.hitos ? [{ version: 5 as const, hitos: preprodV5.hitos }] : []),
  ...(preprodV4.hitos ? [{ version: 4 as const, hitos: preprodV4.hitos }] : []),
  ...(preprodV3.hitos ? [{ version: 3 as const, hitos: preprodV3.hitos }] : []),
  ...(preprodV2.hitos ? [{ version: 2 as const, hitos: preprodV2.hitos }] : []),
  ...(v1.hitos ? [{ version: 1 as const, hitos: v1.hitos }] : []),
];
/** Key hashes of known executor agents (see off-chain/src/agent.ts). */
export const agentKeys: string[] = (deployment as Deployment).agent ? [(deployment as Deployment).agent!.keyHash] : [];

export const isDeployed = preprod.settings !== null && preprod.hitos !== null;

/** Tested facts shown on the landing ribbon; kept in sync with `just test`. */
export const facts = { onChainChecks: 87, e2eBranches: 9, actions: 7 };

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
