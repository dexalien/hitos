import { preprod } from "@/lib/config";

// Every transaction that moved one agreement's thread token, oldest first, with
// the action decoded from the redeemer the validator actually ran and the
// execution budget it used. Read from Koios on the server (no CORS there).

export const dynamic = "force-dynamic";

const KOIOS = "https://preprod.koios.rest/api/v1";
const ACTIONS = ["Withdraw", "Pause", "Resume", "Refund", "Expire"] as const;

type Redeemer = { purpose: string; unit: { mem: string; steps: string }; datum: { value: { constructor?: number } } };
type TxInfo = {
  tx_hash: string;
  tx_timestamp: number;
  plutus_contracts: { script_hash: string; input: { redeemer: Redeemer } }[] | null;
};

const headers = () => {
  const token = process.env.KOIOS_TOKEN;
  return { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
};

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!preprod.hitos || !/^[0-9a-f]{64}$/.test(token)) return Response.json({ error: "bad token" }, { status: 400 });
  const policy = preprod.hitos.policyId;

  const txs = await fetch(`${KOIOS}/asset_txs?_asset_policy=${policy}&_asset_name=${token}&_history=true`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!txs.ok) return Response.json({ error: `Koios answered ${txs.status}` }, { status: 502 });
  const hashes = ((await txs.json()) as { tx_hash: string }[]).map((t) => t.tx_hash);
  if (hashes.length === 0) return Response.json([]);

  const info = await fetch(`${KOIOS}/tx_info`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ _tx_hashes: hashes, _scripts: true, _inputs: false, _metadata: false, _assets: false, _withdrawals: false, _certs: false }),
    cache: "no-store",
  });
  if (!info.ok) return Response.json({ error: `Koios answered ${info.status}` }, { status: 502 });

  const rows = ((await info.json()) as TxInfo[]).map((t) => {
    const ours = (t.plutus_contracts ?? []).filter((c) => c.script_hash === policy);
    const spend = ours.find((c) => c.input.redeemer.purpose === "spend");
    const action = spend
      ? (ACTIONS[spend.input.redeemer.datum.value.constructor ?? -1] ?? "Other")
      : ours.some((c) => c.input.redeemer.purpose === "mint")
        ? "Open"
        : "Other";
    const mem = ours.reduce((n, c) => n + Number(c.input.redeemer.unit.mem), 0);
    const steps = ours.reduce((n, c) => n + Number(c.input.redeemer.unit.steps), 0);
    return { hash: t.tx_hash, time: t.tx_timestamp * 1000, action, mem, steps };
  });
  rows.sort((a, b) => a.time - b.time);
  return Response.json(rows);
}
