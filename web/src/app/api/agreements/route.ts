import { hitosDeployments } from "@/lib/config";

// Read-only view of the agreements at the Hitos script address, so the panel
// shows real preprod data without a provider key or a wallet. Koios is public
// but does not allow browser origins, so the request goes through here.
// KOIOS_TOKEN (server-side, optional) raises the rate limit.

export const dynamic = "force-dynamic";

type KoiosUtxo = {
  tx_hash: string;
  tx_index: number;
  address: string;
  value: string;
  inline_datum: { bytes: string } | null;
  asset_list: { policy_id: string; asset_name: string; quantity: string }[] | null;
};

export async function GET(req: Request) {
  // ?address= picks one deployment (the off-chain library asks per address); default: the current one.
  const asked = new URL(req.url).searchParams.get("address");
  const target = asked ? hitosDeployments.find((d) => d.hitos.address === asked) : hitosDeployments[0];
  if (!target) return Response.json([]);
  const token = process.env.KOIOS_TOKEN;
  const res = await fetch("https://preprod.koios.rest/api/v1/address_utxos", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ _addresses: [target.hitos.address], _extended: true }),
    cache: "no-store",
  });
  if (!res.ok) return Response.json({ error: `Koios answered ${res.status}` }, { status: 502 });
  const utxos = (await res.json()) as KoiosUtxo[];
  // The same shape Mesh providers return from fetchAddressUTxOs.
  return Response.json(
    utxos.map((u) => ({
      input: { txHash: u.tx_hash, outputIndex: u.tx_index },
      output: {
        address: u.address,
        amount: [
          { unit: "lovelace", quantity: u.value },
          ...(u.asset_list ?? []).map((a) => ({ unit: a.policy_id + a.asset_name, quantity: a.quantity })),
        ],
        plutusData: u.inline_datum?.bytes,
      },
    })),
  );
}
