import { preprod } from "@/lib/config";

// Read-only view of the contracts-library Settings UTxO, whose `pause_protocol`
// brakes every withdrawal. Same Koios path as /api/agreements: no key needed in
// the browser. Returns the raw inline datum; the panel decodes it with the
// off-chain package so there is a single decoder.

export const dynamic = "force-dynamic";

type KoiosUtxo = {
  inline_datum: { bytes: string } | null;
  asset_list: { policy_id: string; asset_name: string }[] | null;
};

export async function GET() {
  const s = preprod.settings;
  if (!s) return Response.json({ datum: null });
  const token = process.env.KOIOS_TOKEN;
  const res = await fetch("https://preprod.koios.rest/api/v1/address_utxos", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ _addresses: [s.address], _extended: true }),
    cache: "no-store",
  });
  if (!res.ok) return Response.json({ error: `Koios answered ${res.status}` }, { status: 502 });
  const utxos = (await res.json()) as KoiosUtxo[];
  const settings = utxos.find(
    (u) => u.inline_datum && (u.asset_list ?? []).some((a) => a.policy_id === s.policyId && a.asset_name === s.tokenName),
  );
  return Response.json({ datum: settings?.inline_datum?.bytes ?? null });
}
