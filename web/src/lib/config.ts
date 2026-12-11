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
export const facts = { onChainChecks: 35, e2eBranches: 8, actions: 6 };

export const explorer = {
  tx: (hash: string) => `${site.explorer}/transaction/${hash}`,
  address: (addr: string) => `${site.explorer}/address/${addr}`,
  policy: (id: string) => `${site.explorer}/tokenPolicy/${id}`,
};
