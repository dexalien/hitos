# Hitos

**Paid by milestone. Paused by people.** Optimistic milestone payments on Cardano: a funder locks a budget once, the executor withdraws each tranche on its date, and a 2-of-3 committee can pause, resume or refund when there is a dispute.

Paying for work in instalments today means trusting one side: either the client holds the money and can withhold it after the work is delivered, or the contractor is paid up front and the client has no recourse. A plain time-lock removes the client's discretion but also removes any brake. Hitos keeps the money moving on its own by default and gives a small committee a single lever: stop the next tranche, then either resume or send what is left back to the funder.

Built on Cardano preprod at the Cardano DevX Hackathon (10–13 Dec 2026), scaffolded with cardano-init and composed with ContractsLibrary.

| | |
|---|---|
| Live app | https://hitos-ten.vercel.app (preprod; read-only sample without a wallet) |
| Run it locally | `just frontend` → http://localhost:3000 (read-only sample without a wallet) |
| Example agreement | [`7e4dd67cac5ffba7…`](https://preprod.cardanoscan.io/transaction/7e4dd67cac5ffba7b1c39d7c8f7aee0fe6360d31df268b5f176c20287d9d1959) opened, withdrawn, paused and resumed on preprod |
| Docs in the app | `/docs`: actions, attacks, ContractsLibrary usage, deployment, scope |

## Team

| Member | Role |
|---|---|
| [@dexalien](https://github.com/dexalien) | Contracts, off-chain and frontend |
| [@licgermancardenas-crypto](https://github.com/licgermancardenas-crypto) | Product, pitch and business model |

## Deployed on preprod

| Script | Identifier |
|---|---|
| Hitos validator (spend) | [`addr_test1wrppvaj3lf950lyf3x2tjjwnc4h5p0s9qc8ex9e5wkdev0scklgak`](https://preprod.cardanoscan.io/address/addr_test1wrppvaj3lf950lyf3x2tjjwnc4h5p0s9qc8ex9e5wkdev0scklgak) |
| Hitos thread-token policy (mint, same script) | [`c2167651fa4b47fc898994b949d3c56f40be05060f931734759b963e`](https://preprod.cardanoscan.io/tokenPolicy/c2167651fa4b47fc898994b949d3c56f40be05060f931734759b963e) |
| ContractsLibrary Settings | [`addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel`](https://preprod.cardanoscan.io/address/addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel) · policy [`666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9`](https://preprod.cardanoscan.io/tokenPolicy/666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9) |

Every identifier and transaction is also in [`deployments/preprod.json`](deployments/preprod.json), which the frontend reads.

## How it works

1. The **funder** opens an agreement: a thread token is minted from a spent seed UTxO and locked at the Hitos address together with the whole budget. The datum holds the funder, the executor, the committee, the threshold, the milestones and the expiry date.
2. Once a milestone's date has passed, the **executor** withdraws it. The rest stays at the script with the same token. On the last milestone the token is burned.
3. If there is a dispute, **2 of 3 committee members** pause the agreement. Withdrawals stop until they resume it, or they refund everything left to the funder.
4. The protocol **operator** can stop every withdrawal at once through the ContractsLibrary Settings flag `pause_protocol`.
5. If nobody acts, the funder recovers what is left after the expiry date.

| Action | Signed by | When | What the validator checks |
|---|---|---|---|
| Open | funder | — | unique token from a spent seed; sent to the script with a well-formed datum and at least the sum of the milestones |
| Withdraw | executor | validity range starts at or after the next unlock date | status Active; Settings not paused (reference input); tranche paid to the executor; continuation keeps input − tranche and the datum minus that milestone; token burned on the last one |
| Pause | 2 of 3 members | any time | Active → Paused; same value and token; every other field unchanged |
| Resume | 2 of 3 members | any time | Paused → Active; same value and token |
| Refund | 2 of 3 members | while paused | everything left goes to the funder; token burned |
| Expire | funder | after expiry | funder takes what is left; token burned |

## Architecture

```mermaid
flowchart LR
  W[CIP-30 wallet] --> F[Frontend: Next.js]
  F --> O[Off-chain: MeshJS 2]
  O -->|reads| B[blueprint/plutus.json]
  O -->|submits| P[Cardano preprod]
  P --> V[Hitos validator: Aiken]
  V -->|reference input| S[Settings: ContractsLibrary]
```

The CIP-57 blueprint is the only interface between on-chain and off-chain: the off-chain library bundles it at build time and applies the Settings parameters to the Hitos script.

---

## On-chain: one script that mints, holds and releases

One Aiken validator, [`on-chain/validators/hitos.ak`](on-chain/validators/hitos.ak), with a `mint` handler for the thread token and a `spend` handler for the agreement, so the token policy and the script address share one hash. Types live in [`on-chain/lib/hitos/types.ak`](on-chain/lib/hitos/types.ak); the full rules are in [`spec/hitos.md`](spec/hitos.md).

### Datum

| Field | Type | Meaning |
|---|---|---|
| `funder` | `VerificationKeyHash` | locks the budget, refunded or recovers after expiry |
| `executor` | `VerificationKeyHash` | receives each tranche |
| `members` | `List<VerificationKeyHash>` | the committee |
| `threshold` | `Int` | signatures needed to pause, resume or refund |
| `milestones` | `List<Milestone{amount, unlock_at}>` | remaining tranches, ordered by date |
| `expire_at` | `Int` (POSIX ms) | from then on the funder can recover the rest |
| `status` | `Active \| Paused` | dispute state of this agreement |

### Security

| Attack | Defence | Test |
|---|---|---|
| Double satisfaction | exactly one agreement input per transaction | `double_satisfaction_fails` |
| Fake UTxO at the script address | only UTxOs holding the thread token are agreements | `fake_agreement_without_token_fails` |
| Time manipulation | dates are compared with the lower bound of the validity range | `withdraw_before_unlock_fails`, `expire_at_deadline_fails` |
| Altered continuation | the expected datum is rebuilt and compared whole | `withdraw_with_altered_datum_fails` |
| Taking more than the tranche | continuation keeps input − tranche | `withdraw_taking_more_than_the_milestone_fails` |
| Withdrawing during a dispute | status must be Active and Settings unpaused | `withdraw_while_agreement_paused_fails`, `withdraw_while_protocol_paused_fails` |
| One member pausing alone | ContractsLibrary `members_signed` with the threshold | `pause_by_one_member_fails`, `pause_by_executor_fails` |
| Refund to someone else | the whole value must reach the funder | `refund_to_someone_else_fails` |
| Unreachable or unordered agreement | checked when the token is minted | `open_unreachable_threshold_fails`, `open_unordered_milestones_fails` |

`aiken check` runs 35 tests: 28 for Hitos and 7 from the template.

---

## Off-chain: every action as a transaction builder

| What | Where |
|---|---|
| Transaction builders (open, withdraw, pause/resume, refund, expire, co-sign) | [`off-chain/src/hitos.ts`](off-chain/src/hitos.ts) |
| Devnet end-to-end test (Yaci DevKit) | [`off-chain/src/hitos.integration.test.ts`](off-chain/src/hitos.integration.test.ts) |
| Preprod deploy and demo | [`off-chain/src/deploy-preprod.ts`](off-chain/src/deploy-preprod.ts) |
| Frontend | [`web/`](web/) |

The devnet test runs one agreement through open → withdraw → early withdraw rejected → pause 2/3 → withdraw while paused rejected → resume by one member rejected → resume 2/3 → withdraw rejected by the Settings brake → withdraw → pause → refund, and a second one through expire.

Committee actions in the frontend are co-signed without a server: the first member builds and signs, copies the partially signed transaction, and the second member pastes it, signs and submits.

---

## Proof on preprod

The demo agreement, as it ran on chain.

| Step | Transaction |
|---|---|
| Settings launch | [`da489f132708df03…`](https://preprod.cardanoscan.io/transaction/da489f132708df036a8f9d4fb05b8388e5f2f04623c55f55f5114594471425bb) |
| Open agreement | [`7e4dd67cac5ffba7…`](https://preprod.cardanoscan.io/transaction/7e4dd67cac5ffba7b1c39d7c8f7aee0fe6360d31df268b5f176c20287d9d1959) |
| Withdraw milestone 1 | [`fb6daba4f13886f6…`](https://preprod.cardanoscan.io/transaction/fb6daba4f13886f60d2301850d3e5616a8e8751041b38a8cef0e87af2fa9c423) |
| Pause (2 of 3) | [`027bc2c2053b7869…`](https://preprod.cardanoscan.io/transaction/027bc2c2053b7869efe36b65aa79dec6ed75bafc3cf17b9fb62f75ca821a9715) |
| Resume (2 of 3) | [`78eb41f41384f4b2…`](https://preprod.cardanoscan.io/transaction/78eb41f41384f4b2d935792a536b1441285fa466c4338476b303a709010d1575) |
| Open agreement (refunded) | [`782d4c5588437cee…`](https://preprod.cardanoscan.io/transaction/782d4c5588437cee69970e1015ed142d76b4c3ba1a0ef7f361f47503ca8d70bf) |
| Pause before refund | [`7cce758941399bc4…`](https://preprod.cardanoscan.io/transaction/7cce758941399bc4b50fefdd61aae3dad071f2536ae393ebb7987e4a559c834f) |
| Refund (2 of 3) | [`c3f776f1afe3f7fc…`](https://preprod.cardanoscan.io/transaction/c3f776f1afe3f7fc8875ba677c2cfb33939eb68e0eabe8acee08260a6e8b3f15) |

Rejected attempts (early withdraw, withdraw while paused, one-member pause) are not on chain by design: the ledger refuses them. They are covered by the Aiken tests above and by the devnet end-to-end test.

## What is real and what is a stand-in

| Real | Stand-in, and why |
|---|---|
| Validator, thread token, committee check and Settings brake on preprod | The committee of the demo is three accounts of one test wallet, so one person can produce every signature |
| Every branch exercised end to end on a Yaci devnet | Demo dates are minutes apart, not weeks |
| Frontend builds and submits real transactions with a CIP-30 wallet | Without a wallet or provider key the panel shows fixed example data |

## Built at the event, and what we reused

The first commit is the project generated by `cardano-init 0.6.1 --contracts-library --devnet yaci`; everything after it was written during the hackathon. Reused as-is: ContractsLibrary Settings (`contracts-library-aiken`, `@contracts-library/meshjs`) and its `smart_wallet` committee check. New for the hackathon: the Hitos validator and its tests, the Hitos transaction builders, the devnet end-to-end test, the preprod deploy script and the frontend.

## Repository layout

| Path | Contents |
|---|---|
| `on-chain/` | Aiken validator and tests |
| `off-chain/` | MeshJS transaction builders, tests and deploy script |
| `web/` | Frontend (Next.js) |
| `devnet/` | Yaci DevKit wiring for the end-to-end tests |
| `blueprint/` | CIP-57 blueprint generated by `aiken build` |
| `deployments/` | Preprod identifiers and transactions |
| `spec/` | Protocol specification |

## Run it

Requirements: Node ≥ 22, [just](https://github.com/casey/just), Aiken 1.1, and Yaci DevKit for the devnet tests (Linux, macOS or WSL).

```bash
just build      # on-chain first, then the off-chain library that bundles the blueprint
just test       # aiken check, off-chain tests and the devnet end-to-end tests
cp web/.env.example web/.env.local   # paste a preprod Blockfrost project ID or Koios token
just frontend   # http://localhost:3000
```

Try it as a reviewer: open `/app` without a wallet to browse the sample; to act on real agreements, switch Lace or Eternl to preprod, get tADA from the [Cardano testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet), paste a provider key in the panel, and open a new agreement with your own key hash as executor and three committee keys.

To deploy your own instance: put `MNEMONIC` and `DEMETER_API_KEY` in `off-chain/.env.local` and run `just deploy-preprod`.

## Honest limits

- The committee is a fixed list chosen at opening; members cannot be rotated.
- Milestones release ADA only; native tokens are not supported yet.
- The Settings brake is global: one operator key can stop every agreement, by design.
- Listing agreements reads every UTxO at the script address; a large deployment would want an indexer.

## Build timeline

| When (UTC) | What happened |
|---|---|
| 10 Dec 12:47 | chore: scaffold project with cardano-init |
| 10 Dec 13:40 | chore: target preprod and add the Hitos spec |
| 10 Dec 13:42 | feat(on-chain): Hitos validator with thread token, milestones, committee and Settings brake |
| 10 Dec 14:48 | feat(off-chain): Hitos transaction builders and devnet end-to-end test |
| 10 Dec 15:58 | feat(off-chain): reopen a partially signed transaction for committee co-signing |
| 10 Dec 15:58 | feat(web): landing, docs and agreements panel |

## Licence

[MIT](LICENSE).
