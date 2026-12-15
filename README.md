<p align="center">
  <a href="https://hitos-ten.vercel.app"><img src="docs/brand/mark.svg" alt="Hitos" width="88" /></a>
</p>

<h1 align="center">Hitos</h1>

<p align="center">
  <b>Paid by milestone. Paused by people.</b><br/>
  <a href="https://hitos-ten.vercel.app">Live app</a> ·
  <a href="https://hitos-ten.vercel.app/docs">Technical docs</a> ·
  Pitch <a href="pitch.pdf">PDF</a> / <a href="docs/pitch.md">EN</a> / <a href="docs/pitch.es.md">ES</a> ·
  Business model <a href="docs/business-model.md">EN</a> / <a href="docs/business-model.es.md">ES</a> ·
  <a href="https://hitos-ten.vercel.app/llms.txt">llms.txt</a> ·
  <a href="https://preprod.cardanoscan.io/address/addr_test1wpxrcgwus3h95epplz4lkfu03fqxg9rnpmktqx8phq3pj4sueqmap">The contract on Cardanoscan</a>
</p>

<p align="center">
  <a href="https://hitos-ten.vercel.app"><img src="docs/media/cover.png" alt="Hitos: paid by milestone, paused by people. ADA flows along a line of milestone gates; three gates are open and the fourth is amber, paused by the committee." width="820" /></a>
</p>

**Optimistic milestone payments on Cardano, for people or automated agents.** A funder locks a budget once, split into dated milestones. The executor withdraws each tranche once its date has passed, with nobody approving it. If something goes wrong, a 2-of-3 committee can pause the agreement before the next tranche and then resume it or refund the funder, and a protocol-wide brake can stop every withdrawal at once. Programs that want a sign-off can turn on approval mode, and each milestone then waits for the funder or the committee to approve it. Every rule is enforced by one Aiken validator on preprod, and every step is a transaction anyone can read.

Built at the Cardano DevX Hackathon (10–13 Dec 2026), scaffolded with cardano-init and composed with ContractsLibrary.

| | |
|---|---|
| Repository | https://github.com/dexalien/hitos |
| Network | Cardano preprod |
| Hitos validator (spend) | [`addr_test1wpxrcgwus3h95epplz4lkfu03fqxg9rnpmktqx8phq3pj4sueqmap`](https://preprod.cardanoscan.io/address/addr_test1wpxrcgwus3h95epplz4lkfu03fqxg9rnpmktqx8phq3pj4sueqmap) |
| Thread-token policy (mint, same script) | [`4c3c21dc846e5a6421f8abfb278f8a406414730eecb018e1b8221956`](https://preprod.cardanoscan.io/tokenPolicy/4c3c21dc846e5a6421f8abfb278f8a406414730eecb018e1b8221956) |
| Earlier deployments, still served by the app and the SDK | v4, ADA only and the withdrawal cutoff: [`addr_test1wz6wg5j3mt…`](https://preprod.cardanoscan.io/address/addr_test1wz6wg5j3mt8hy2yrh8snjhtltl5n4k4mgg6045au98lwl3g6f6hcp) · v3, tagged payouts: [`addr_test1wzcsq0tzpe…`](https://preprod.cardanoscan.io/address/addr_test1wzcsq0tzpet9yfzqhtndlpa88e6fg8vk5eu4q5g7mdqf2vggy5ae7) · v2, approval mode: [`addr_test1wznat9d533…`](https://preprod.cardanoscan.io/address/addr_test1wznat9d533unp5zt94t9nhwalpy7klr9nzw883v0t5lsu6gvydm3q) · v1, the first: [`addr_test1wrppvaj3lf…`](https://preprod.cardanoscan.io/address/addr_test1wrppvaj3lf950lyf3x2tjjwnc4h5p0s9qc8ex9e5wkdev0scklgak) ([what changed](spec/hitos.md#deployments)) |
| ContractsLibrary Settings | [`addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel`](https://preprod.cardanoscan.io/address/addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel) · policy [`666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9`](https://preprod.cardanoscan.io/tokenPolicy/666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9) |
| A milestone withdrawn on chain | [`fb6daba4f13886f6…`](https://preprod.cardanoscan.io/transaction/fb6daba4f13886f60d2301850d3e5616a8e8751041b38a8cef0e87af2fa9c423) (v1) |
| A 2-of-3 committee pause on chain | [`027bc2c2053b7869…`](https://preprod.cardanoscan.io/transaction/027bc2c2053b7869efe36b65aa79dec6ed75bafc3cf17b9fb62f75ca821a9715) (v1) |
| A pause co-signed by two people, each with their own wallet | [`9e2b59fa4af1240b…`](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19) (v1) |
| Live app | https://hitos-ten.vercel.app |
| Plain-text summary | [`/llms.txt`](https://hitos-ten.vercel.app/llms.txt) ([source](web/public/llms.txt)) |

## Team

| Member | Role |
|---|---|
| [@dexalien](https://github.com/dexalien) | Contracts, off-chain and frontend |
| [@licgermancardenas-crypto](https://github.com/licgermancardenas-crypto) | Product, pitch and business model |

## At a glance

- **What it is.** One Aiken validator with a mint and a spend handler, its MeshJS transaction builders, and a web app, all running on Cardano preprod.
- **Who uses it.** Anyone who pays for work in instalments: a client and a contractor, a grant program and a builder, a DAO and a service provider, or an automated agent doing the work.
- **What it does.** Releases each tranche to the executor on its date without anyone signing off, and lets a committee stop the next tranche when there is a dispute.
- **Agents welcome.** The executor can be a person or an automated agent. The agreement is the agent's policy: how much, when and to whom. The agent acts on its own inside it, and people keep the brake. [Run on preprod](#an-agent-as-executor).
- **What keeps it safe.** A unique thread token per agreement, dates checked against the transaction's validity range, the whole continuation datum compared, a 2-of-3 signature check from ContractsLibrary, and a protocol-wide brake read from the Settings UTxO.
- **How to try it.** Open the live app: with nothing installed it reads the real agreements on preprod, and a **Sample** tab shows every state at a glance; with a CIP-30 wallet on preprod and a provider key it also acts on them.
- **Live, with two demo shortcuts.** Contracts, tokens, signatures and transactions are live on preprod, including a pause [co-signed by two people](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19), each in their own browser wallet. To make the demo easy to replay, the sample committee is three accounts of one test wallet and the dates are minutes apart. See [Live on preprod and demo shortcuts](#live-on-preprod-and-demo-shortcuts).

## The problem

Paying for work in instalments means one side has to trust the other:

- **If the client holds the money**, they can withhold a tranche after the work is delivered, and the contractor has no recourse.
- **If the contractor is paid up front**, the client has nothing left to hold back when the work stops.
- **A plain time-lock** removes the client's discretion but also removes any brake: once the date passes, the money goes, whatever happened.

Hitos is optimistic: money moves on its own by default, and a small committee holds a single lever. It cannot redirect funds or change the schedule. It can only stop the next tranche, and then either resume or send what is left back to the funder.

## Why not vesting and a multisig?

| Tool | What it does well | What it misses |
|---|---|---|
| Vesting or a time-lock | pays on schedule with nobody in the loop | no brake: once the date passes, the money goes, whatever happened |
| A multisig that approves each payment | full control over every tranche | someone has to sign every payment by hand; for a program with 20 teams and 3 milestones each that is 60 approvals, and approving is the bottleneck in small programs |
| Hitos | pays on schedule by default, and the same 2-of-3 signature is needed only for the exceptions: pause, resume, refund | a sign-off on every tranche, for programs that want one: that is the optional approval mode |

Hitos is optimistic on purpose: it flips the burden. Instead of people approving every payment, money flows on its dates and people step in only when something goes wrong. Expiry guarantees the funder gets back whatever is left even if nobody acts. Programs that want to sign off each tranche can do so with the approval mode: each milestone then waits for an [Approve](#what-each-party-can-do) from the funder or the committee.

## Words used here

| Word | Meaning |
|---|---|
| Agreement | One locked budget with its milestones, held at the Hitos script address (a UTxO with an inline datum). |
| Funder | The party that locks the budget and gets it back on refund or after expiry (`funder`). |
| Executor | The party that receives each tranche (`executor`). |
| Milestone | One tranche: an amount in lovelace and the date from which it can be withdrawn (`Milestone{amount, unlock_at}`). |
| Committee | The members whose signatures can pause, resume or refund, and how many are needed (`members`, `threshold`). |
| Thread token | A token minted once per agreement and burned when it closes. Only UTxOs holding one count as agreements. |
| Settings | The ContractsLibrary UTxO read as a reference input; its `pause_protocol` flag stops every withdrawal. |
| Expiry | The date after which the funder can take back whatever is left (`expire_at`). |

## What each party can do

| Action | Who signs | When | Example on preprod |
|---|---|---|---|
| Open | funder | any time | [agreement opened in approval mode with 6 ADA in two milestones](https://preprod.cardanoscan.io/transaction/275ac97204ea6800846119baa4fdeb44553d418f3394e46ab492f6075980b3eb) |
| Withdraw | executor | from the milestone's date until the expiry | [first milestone, 3 ADA, withdrawn in a tagged payout](https://preprod.cardanoscan.io/transaction/9fc030a1b9f25e20c658e3081ab54091604427dafaf7d36f756aedb46c2fc2d6) |
| Approve | funder alone, or 2 of 3 members | approval mode, while active, before each withdrawal | [milestone approved by two members](https://preprod.cardanoscan.io/transaction/0c5459bd078e22b6a978b2225b573c500245181e1e287d640f3b8cc48c9dfa33), then [withdrawn](https://preprod.cardanoscan.io/transaction/9fc030a1b9f25e20c658e3081ab54091604427dafaf7d36f756aedb46c2fc2d6) |
| Pause | 2 of 3 members | while active | [paused by members 1 and 2, co-signed](https://preprod.cardanoscan.io/transaction/a6be197f5b2265b7027a00b238fc3368dee471b76349ee7347620699c2beb406) |
| Resume | 2 of 3 members | while paused | [resumed by members 2 and 3](https://preprod.cardanoscan.io/transaction/8bf3ab6ecdab23e0238cdcc7b4e3c293792408498e77ad537a06b3f7e33c947b) |
| Refund | 2 of 3 members | while paused | [everything it held refunded to the funder in a tagged output, token burned](https://preprod.cardanoscan.io/transaction/3eeb5c72aeacbdf9bb12ec981642993894f9c4140442cdee8a3c607ece75d024) |
| Expire | funder | after expiry | [a short agreement recovered by its funder after expiry, token burned](https://preprod.cardanoscan.io/transaction/3884b19b7dd499846e6b3f29aa933102b2ed68e3408177b4c3ea63e320e2c6be) |

## How a payment moves

```mermaid
flowchart LR
  F["Funder"] -->|"1 · Open<br/>budget + thread token"| H(["Hitos script<br/>one UTxO per agreement"])
  H -->|"2 · Withdraw<br/>tranche on its date"| E["Executor"]
  C["Committee<br/>2 of 3 members"] -->|"3 · Pause, Resume"| H
  S["Settings<br/>ContractsLibrary"] -.->|"4 · Brake<br/>read as reference input"| H
  H -.->|"5 · Refund or Expire<br/>what is left"| F
```

1. **Open.** The funder spends a seed UTxO; the validator mints a thread token named after it and requires it to arrive at the script address with a well-formed datum and exactly the sum of the milestones in ADA.
2. **Withdraw.** Once the next milestone's date is at or before the transaction's lower validity bound, the executor takes that tranche, in a transaction that must end by the expiry. The rest stays at the script with the same token and the datum minus that milestone. On the last milestone the token is burned.
3. **Pause and resume.** Two of three committee members sign; the status changes from Active to Paused, or back, and nothing else may change. While paused, withdrawals fail.
4. **Brake.** The Settings flag `pause_protocol`, read as a reference input, stops withdrawals on every agreement at once.
5. **Refund or expire.** While paused, two members can send everything left to the funder. If nobody acts, the funder recovers what is left after the expiry date. Either way the thread token is burned.

## Guardrails

Each one is enforced by the validator and covered by a named test in [`on-chain/validators/hitos.ak`](on-chain/validators/hitos.ak).

| Attack | Defence | Test |
|---|---|---|
| Double satisfaction | one agreement input of this script per transaction, counted by payment credential so a stake variant of the address does not slip through; every payout is tagged with the agreement's thread-token name, so from v3 on one output can never pay two agreements | `double_satisfaction_fails`, `double_satisfaction_across_stake_addresses_fails`, `withdraw_payout_tagged_for_another_agreement_fails` |
| Tranche to someone else | the payout must go to the executor and carry the agreement's tag | `withdraw_to_someone_else_fails`, `withdraw_untagged_payout_fails` |
| Fake UTxO at the script address | only UTxOs holding the thread token are agreements | `fake_agreement_without_token_fails` |
| Time manipulation | unlock dates and the expiry for the funder are checked against the start of the validity range, and the cutoff for withdrawals against its end, so a transaction cannot claim to be earlier or later than it is | `withdraw_before_unlock_fails`, `expire_at_deadline_fails` |
| Altered continuation | the expected datum is rebuilt and compared whole | `withdraw_with_altered_datum_fails` |
| Taking more than the tranche | the continuation keeps exactly input − tranche | `withdraw_taking_more_than_the_milestone_fails`, `prop_withdraw_leaving_any_other_amount_fails` |
| Value riding above the schedule | an agreement holds exactly the sum of its remaining milestones: at opening, and after every withdrawal, approval, pause and resume | `prop_open_with_any_other_amount_fails`, `prop_pause_leaving_any_other_amount_fails`, `prop_whole_lifecycle_conserves_value` |
| A reference script attached to the agreement | refused at opening and in every continuation, so nobody can raise the fees of later transactions | `open_with_a_reference_script_fails`, `continuation_with_a_reference_script_fails` |
| Withdrawing during a dispute | status must be Active and Settings unpaused | `withdraw_while_agreement_paused_fails`, `withdraw_while_protocol_paused_fails` |
| One member acting alone | ContractsLibrary `members_signed` with the threshold | `pause_by_one_member_fails`, `pause_by_executor_fails` |
| Refund to someone else, or only part of it | everything the agreement holds must reach the funder in an output tagged for this agreement | `refund_to_someone_else_fails`, `refund_keeping_the_extra_fails`, `refund_underpaid_fails` |
| Other assets slipped into an agreement | an agreement holds only ADA and its thread token, at opening and in every continuation | `open_with_another_token_fails`, `withdraw_continuation_with_another_token_fails` |
| Executor racing the funder after expiry | a withdrawal must end by the expiry | `withdraw_after_expiry_fails`, `withdraw_without_an_end_fails`, `prop_withdraw_valid_past_expiry_fails` |
| Funds trapped by the protocol brake or a pause | the brake and a pause hold withdrawals only: the committee can still refund and the funder can still expire | `refund_while_protocol_paused`, `expire_while_protocol_paused`, `expire_while_agreement_paused` |
| Unreachable or unordered agreement | checked when the token is minted | `open_unreachable_threshold_fails`, `open_unordered_milestones_fails` |
| Withdrawing an unapproved milestone | in approval mode Withdraw needs the approval flag, and the continuation clears it for the next milestone | `withdraw_unapproved_milestone_fails`, `withdraw_keeping_the_approval_fails` |
| Approving alone or as the executor | only the funder, or the committee with its threshold, can approve | `approve_by_one_member_fails`, `approve_by_executor_fails` |

`aiken check` runs 94 tests: 87 for Hitos and 7 from the template. Fourteen of the Hitos tests are property tests, each run on 100 random cases: any well-formed schedule opens and any underfunded one is refused; no withdrawal pays more than the milestone or lands before its date; fewer than two members never pause or refund; a refund short of the whole value is always refused; no withdrawal is valid past the expiry; an agreement never holds one lovelace more or less than it owes; and a whole lifecycle, from opening through every withdrawal with a pause and a resume in between, leaves exactly what is still owed at each step and nothing at the end.

## How it was checked

Each layer is checked on its own, and each review's findings were fixed in a new deployment.

| Layer | What is checked | Result |
|---|---|---|
| Validator, by example | 73 hand-written tests: every action, and a rejected attempt for each known attack (double satisfaction, payouts to the wrong party or without the agreement's tag, partial refunds, one member acting alone, fake agreements, extra tokens, withdrawals too early, after expiry or with no end) | all pass |
| Validator, by property | 14 rules, each on 100 random cases: schedules, amounts, signer sets, validity ranges, and whole lifecycles from opening to the last withdrawal | every rule holds |
| Off-chain library | 14 unit tests: datum round trips, every deployment's address rebuilt from its compiled code, the checks before opening, the withdrawal window, the mainnet path | all pass |
| End to end on a devnet | every branch of an agreement on a Yaci DevKit devnet, approval mode and refused attempts included, through `just test` | all pass |
| On preprod | every action as a real transaction on the current deployment: open, approve, withdraw, a co-signed pause, resume, refund and expire from the deploy script, and the [SDK](docs/sdk.md) guide end to end; the agent's run and the browser-wallet transactions are on the first deployment | recorded in [`deployments/`](deployments) |
| Adversarial review | the validator read the way an attacker would: one output paying twice, value left outside the rules, time races, signer tricks, and every claim in these docs against the code | each finding fixed in the next deployment, below |

What each review changed:

| Version | Found | Fixed |
|---|---|---|
| v3 | one payout could count for two agreements held at different stake variants of the address; a refund had to return only the milestones, not everything the agreement held | inputs counted by payment credential, every payout tagged with the agreement's thread-token name, whole-value refund, enterprise address and 28-byte keys checked at opening |
| v4 | tokens other than ADA sent into an agreement sat outside its rules; after expiry the executor could still race the funder | an agreement holds only ADA and its thread token, at opening and in every continuation; a withdrawal must end by the expiry |
| v5 | an agreement could hold more than its milestones, and the last withdrawal took the difference; a reference script could be attached to the agreement's output | an agreement holds exactly the sum of its remaining milestones at every step; reference scripts are refused; the library asks for room between the last milestone and the expiry, scales the minimum with the committee's size, and serves only the current validator on mainnet |

What is still open, an external audit first, is in the [trust model](#trust-model-and-known-limits) and the [road to mainnet](#road-to-mainnet).

## Trust model and known limits

What each power can and cannot do, and the limits we know of, with how each one is handled.

| Power or limit | What it means | How it is handled |
|---|---|---|
| The committee can refund what is left | two members can send every tranche not yet withdrawn back to the funder, even if the executor has delivered work whose date has not come | what was withdrawn stays withdrawn, and the committee is written into the agreement when it opens, so the executor sees who holds the brake before doing any work; a [joint committee](#what-comes-next) with one member per side and a neutral one is next |
| The protocol brake | whoever holds the Settings key can stop withdrawals in every agreement at once | it only holds withdrawals: it never moves funds itself, and refunds and expiry keep working, so a brake left on across an agreement's expiry leaves its unwithdrawn tranches to the funder (tested). On preprod it is a test key. Settings accepts a script credential as well as a key, so on mainnet the brake moves to a 2-of-3 multisig ([Road to mainnet](#road-to-mainnet)) |
| A pause stops the whole agreement | the committee cannot pause one milestone and let the others through | with approval mode on, each milestone waits for its own approval, so a disputed one can be held while the ones before it were paid; a per-milestone pause for optimistic agreements is in [What comes next](#what-comes-next) |
| A minimum per output | while it waits for its last milestone, the agreement output holds only that amount, and Cardano needs about 2 ADA for an output with a token and a datum; each tagged payout needs about 1 ADA | the off-chain library and the app refuse a milestone under 1.5 ADA, or a last one under 2.5 ADA (plus 0.15 ADA for each committee member past the third, whose key makes the datum larger), when the agreement opens |
| Earlier deployments keep their rules | agreements opened on v1 to v4 stay on those scripts: v1 and v2 predate the payout tags (a committee could refund one of their agreements together with another and pay the funder once), v1 to v3 predate the ADA-only value and the withdrawal cutoff at expiry, and v1 to v4 accept more than the sum of the milestones | new agreements open only on v5, and a mainnet instance serves v5 alone; the earlier agreements on preprod are demo ones held by demo keys, kept so their history stays readable |
| The payout tag names the token, not the script | a funder who deliberately opens two agreements from one seed under two Hitos scripts (two Settings instances, or two deployments) gives them the same token name, and a committee signing both refunds in one transaction could cover them with one output | it takes the funder building that double opening and their own committee colluding, and the loser is that same funder; the library opens one agreement per transaction and on mainnet serves a single script. Tagging with the script hash as well is noted for the next deployment |
| Expiry is the funder's last word | after `expire_at` the funder can recover what is left even if the committee paused the agreement. Withdrawals close at expiry, so a tranche that was due but not withdrawn by then, because the executor waited or because a pause or the protocol brake was on across the expiry, goes back to the funder | by design: the funder sets the expiry at opening and everyone sees it. The library and the app ask for at least an hour between the last milestone and the expiry; real agreements should leave days, and a committee that pauses near the expiry is deciding in the funder's favour |
| Exact amounts and the network minimum | an agreement holds exactly what it owes, so its output cannot be topped up later; if the network raised its minimum per output above what an agreement holds, its next step could not be built | the minimums asked at opening leave a margin of about a fifth over today's requirement. The steps that leave no output behind never depend on it: the last withdrawal, a refund of an agreement already paused, and the expiry, which always returns everything to the funder. Pausing, resuming, approving and any withdrawal that is not the last would wait for the parameter to come back down |
| Payments in ADA only | a long agreement carries the ADA price risk | an agreement holds only ADA and its thread token, checked at opening and in every continuation, so nothing sits outside the rules; stablecoin milestones are next |
| No audit yet | the validator has 87 tests of its own, 14 of them property tests over random cases, and an end-to-end devnet run of every branch, but no external review | the audit comes before any mainnet funds |

## An agent as executor

The executor does not have to be a person. [`off-chain/src/agent.ts`](off-chain/src/agent.ts) is a wallet that watches its agreements and collects each tranche as soon as it unlocks, with nobody in the loop. It never checks the pause itself: the validator does. While the committee holds an agreement paused, the agent's withdrawal fails script evaluation and cannot be submitted, so the brake does not depend on the agent behaving.

This is the safety model for autonomous executors. Instead of trusting an agent because of who runs it, Hitos bounds what it can do: the datum is a small policy written for one agreement between a funder and an executor. The agent works unattended within that policy, the validator rejects anything outside it, and a 2-of-3 committee supervises and can stop it at any time. The same contract serves a contractor paid per delivery and a bot paid per job.

Nothing here is specific to AI, and that is the point: a cron job, a bot or an AI agent is bounded the same way. Whatever the executor runs on, the contract limits what it can take, and people keep the brake.

Run on preprod with `just agent-demo` (watch mode: `just agent`). This run is on the first deployment:

| Step | Who | Transaction |
|---|---|---|
| Open an agreement with the agent as executor, three tranches of 3 ADA | funder | [`60e26c07…`](https://preprod.cardanoscan.io/transaction/60e26c07553a8663481ac38e57604709ac579a776955f08e5e00cd4b90276a7c) |
| Collect tranche 1 on its date | agent | [`f582e0da…`](https://preprod.cardanoscan.io/transaction/f582e0da81314e4758547007ac147c01fc8f1b1c4f6b68e84af2d0aaa66551a7) |
| Pause | 2 of 3 members | [`8ae38b4e…`](https://preprod.cardanoscan.io/transaction/8ae38b4e888c04e1f551af459404c33673df9c098c3f73e09b8396fe5ca3a616) |
| Tranche 2 unlocks; the agent tries anyway | agent | rejected by the validator, nothing submitted |
| Resume | a different 2 of 3 | [`aa19e916…`](https://preprod.cardanoscan.io/transaction/aa19e916c07add60943ea87c03841217d2fa0b06a6153db669b9c7c6576a181f) |
| Collect tranche 2 | agent | [`d6d10ba6…`](https://preprod.cardanoscan.io/transaction/d6d10ba6b58b193821119332843434305a88929f3d8ddb97910dfe99f23df111) |
| Collect tranche 3; the agreement closes and its token is burned | agent | [`31a216a8…`](https://preprod.cardanoscan.io/transaction/31a216a870794e4c482ead7b872b321bbaf6b8e1d2113fbcd60cd5aa034f52ae) |

A second agreement for the agent stays open on preprod, paused by the committee, so the live app shows an agent held by people: [opened](https://preprod.cardanoscan.io/transaction/38afdf5afce1d3e0cdd74fe310772f761e12ddded8e416578c16049e3853c25b) and [paused](https://preprod.cardanoscan.io/transaction/e545794b00c3479ace18635c3f1c5e79b1acf98155aa1eac1796c6e7cad6c54f) with `npx tsx src/agent.ts --showcase`.

## The record on chain

Every agreement is one UTxO at the script address with an inline datum, so its whole state can be read from any explorer:

| Field | Type | Meaning |
|---|---|---|
| `funder` | `VerificationKeyHash` | locks the budget; refunded, or recovers after expiry |
| `executor` | `VerificationKeyHash` | receives each tranche |
| `members` | `List<VerificationKeyHash>` | the committee |
| `threshold` | `Int` | signatures needed to pause, resume or refund |
| `milestones` | `List<Milestone>` | remaining tranches, ordered by date |
| `expire_at` | `Int` (POSIX ms) | from then on the funder can recover the rest |
| `status` | `Active \| Paused` | dispute state of this agreement |
| `require_approval` | `Bool` | approval mode, fixed when the agreement opens |
| `next_approved` | `Bool` | the next milestone is approved (approval mode only); cleared by each withdrawal |

To follow one agreement, open the [thread-token policy](https://preprod.cardanoscan.io/tokenPolicy/4c3c21dc846e5a6421f8abfb278f8a406414730eecb018e1b8221956) on Cardanoscan (or the earlier deployments': [v4](https://preprod.cardanoscan.io/tokenPolicy/b4e45251dacf722883b9e1395d7f5fe93adabb4234fad3bc29feefc5), [v3](https://preprod.cardanoscan.io/tokenPolicy/b1003d620e56522440bae6df87a73e74941d96a67950511edb409531), [v2](https://preprod.cardanoscan.io/tokenPolicy/a7d595b48c7930d04b2d5659ddddf849eb7c65989c73c58f5d3f0e69), [v1](https://preprod.cardanoscan.io/tokenPolicy/c2167651fa4b47fc898994b949d3c56f40be05060f931734759b963e)): each token is one agreement, and its history lists every transaction that moved it. All demo transactions are also in [`deployments/preprod.json`](deployments/preprod.json), [`preprod-v2.json`](deployments/preprod-v2.json), [`preprod-v3.json`](deployments/preprod-v3.json), [`preprod-v4.json`](deployments/preprod-v4.json) and [`preprod-v5.json`](deployments/preprod-v5.json). In the app, **On-chain history** shows the same record for each open agreement, decoded from chain data.

## Requirements and where each is met

| Requirement | Where it is met |
|---|---|
| Public repository created after the opening | created 10 Dec 2026, 13:39 UTC |
| First commit is the cardano-init output, untouched | [`d2decf0`](https://github.com/dexalien/hitos/commit/d2decf0): `cardano-init 0.6.1 --contracts-library --devnet yaci` |
| Uses ContractsLibrary | Settings read in the validator; `smart_wallet/checks.members_signed` for the committee; `@contracts-library/meshjs` for the Settings transactions |
| `just build` and `just test` pass, including the devnet end-to-end tests | 94 Aiken tests, 23 off-chain unit tests, and two end-to-end tests on Yaci DevKit ([Hitos](off-chain/src/hitos.integration.test.ts), which runs every branch, approval mode included, and the template's) |
| Our own tests for our validators | 87 tests in [`hitos.ak`](on-chain/validators/hitos.ak), 14 of them property tests, 14 off-chain unit tests in [`hitos.test.ts`](off-chain/src/hitos.test.ts) and [`sdk.test.ts`](off-chain/src/sdk.test.ts), and the Hitos end-to-end test |
| What came from the template | [`giftcard.ak`](on-chain/validators/giftcard.ak), [`spec/giftcard.md`](spec/giftcard.md), the off-chain gift card and Settings modules, their 7 Aiken checks, 9 unit tests and end-to-end test come from cardano-init untouched; everything else is ours |
| Validators on preprod, with addresses and policy IDs in the README | the table at the top of this page |
| Team members and an overview in the README | [Team](#team) and this page |
| Frontend against preprod with one command | `just frontend` |
| `.env.example` and a provider key supplied by whoever runs it | [`web/.env.example`](web/.env.example); the key can also be pasted in the app and stays in the browser |
| Hosted frontend (optional) | https://hitos-ten.vercel.app |

## Architecture

```mermaid
flowchart LR
  W["CIP-30 wallet<br/>Lace, Eternl"] --> F["Web app<br/>Next.js"]
  F --> O["Off-chain<br/>MeshJS 2"]
  O --> P["Cardano preprod<br/>Koios / Demeter"]
  P --> V["Hitos validator<br/>Aiken"]
  V --> S["Settings<br/>ContractsLibrary"]
```

The CIP-57 blueprint is the only interface between on-chain and off-chain: the off-chain library bundles it at build time and applies the Settings parameters to the Hitos script.

| Path | Contents |
|---|---|
| [`on-chain/validators/hitos.ak`](on-chain/validators/hitos.ak) | The validator (mint and spend) and its 87 tests |
| [`on-chain/lib/hitos/types.ak`](on-chain/lib/hitos/types.ak) | Datum, redeemer and mint-action types |
| [`off-chain/src/hitos.ts`](off-chain/src/hitos.ts) | Transaction builders: open, withdraw, approve, pause/resume, refund, expire, co-sign; reads and acts on every deployment |
| [`off-chain/src/sdk.ts`](off-chain/src/sdk.ts) | `connectHitos`: the live deployment preconfigured, for platforms that embed Hitos ([guide](docs/sdk.md)); [`sdk-example.ts`](off-chain/src/sdk-example.ts) runs the guide on preprod |
| [`off-chain/src/hitos.integration.test.ts`](off-chain/src/hitos.integration.test.ts) | Devnet end-to-end test of every branch |
| [`off-chain/src/deploy-preprod.ts`](off-chain/src/deploy-preprod.ts), [`deploy-v5-preprod.ts`](off-chain/src/deploy-v5-preprod.ts) | Preprod deploy (Settings and the first deployment) and the current deployment's demo of every action |
| [`off-chain/src/agent.ts`](off-chain/src/agent.ts) | Executor agent: watch mode, the preprod demo run and the showcase agreement |
| [`web/src/app/api/`](web/src/app/api/) | Read-only routes: open agreements and each agreement's history, decoded from Koios |
| [`web/`](web/) | The web app: landing, docs and agreements panel |
| [`deployments/preprod.json`](deployments/preprod.json), [`preprod-v2.json`](deployments/preprod-v2.json), [`preprod-v3.json`](deployments/preprod-v3.json), [`preprod-v4.json`](deployments/preprod-v4.json), [`preprod-v5.json`](deployments/preprod-v5.json) | Every preprod identifier and transaction, for each deployment |
| [`spec/hitos.md`](spec/hitos.md) | Protocol specification |
| [`docs/devex-notes.md`](docs/devex-notes.md) | Developer-experience notes: what worked, where we got stuck with a suggestion for each, and what we learned |

## Try it

1. Open https://hitos-ten.vercel.app/app. **How it works** starts a short guided tour that labels each part of the screen. With no wallet and no key, **Live · preprod** lists the agreements open on every deployment, read through a public indexer, including one whose executor is the agent, paused by the committee. **Sample** shows fixed example data, and **▶ Story** replays the agent run step by step, including the rejected withdrawal. Under each live agreement, **On-chain history** lists every transaction that moved it, with the action decoded from the redeemer the validator ran and the script budget it used.
2. To act on real agreements, install Lace or Eternl, switch it to **preprod**, and get test ADA from the [Cardano testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet).
3. Paste a preprod key in **Provider key**: a [Demeter](https://demeter.run) key or a [Koios](https://koios.rest) token (a Blockfrost project ID also works). It stays in your browser.
4. Press **Connect wallet**. Each agreement now shows only the buttons your key can use in it.
5. Open **New agreement** with your own key hash as executor (shown at the top of the panel), three committee key hashes, and a first milestone a few minutes ahead. When its date passes, **Withdraw next milestone** appears.
6. For a committee action, the first member presses **Pause**, picks the second member and signs, then copies the partially signed transaction to them. The second member pastes it under **Co-sign a transaction**, signs and submits.

If signing fails with "channel … was shutdown", Chrome put the tab to sleep while the wallet window was open. Add `hitos-ten.vercel.app` under `chrome://settings/performance` → **Always keep these sites active**, refresh and sign again.

<p align="center">
  <img src="docs/media/app.png" alt="The agreements panel reading preprod with no wallet. Three agreement cards, each with its state, amount and milestone line on the left and what happens next on the right: an active 5 ADA agreement whose next milestone unlocks in 29 days; a 12 ADA agreement whose executor is an AI agent, paused by the committee, so the validator rejects its withdrawals; and an agreement opened from the app with a browser wallet, whose milestone is due now." width="820" />
</p>

| Screen | Address | What it is for |
|---|---|---|
| Landing | [`/`](https://hitos-ten.vercel.app) | The idea in one picture and the protocol diagram |
| Docs | [`/docs`](https://hitos-ten.vercel.app/docs) | Actions, attacks, ContractsLibrary usage, deployment and scope |
| Agreements | [`/app`](https://hitos-ten.vercel.app/app) | Live agreements with their on-chain history, the Story replay, and every action with a wallet |

## Two-minute walkthrough

| # | Time | On screen | What to say |
|---|---|---|---|
| 1 | 0:00 | Landing, the milestone line | Paying in instalments means trusting one side. Hitos releases each tranche on its date, and a committee can stop the next one. |
| 2 | 0:20 | "How it works", steps 1–2 | The funder locks the budget once; the executor withdraws when the date passes. Nobody approves it. |
| 3 | 0:40 | Steps 3–5 | Two of three members pause on a dispute, then resume or refund. The Settings brake stops everything at once. |
| 4 | 1:00 | `/app`, Live, On-chain history | Real agreements on preprod, read with no wallet. Each step is decoded from the redeemer the validator ran. |
| 5 | 1:20 | `/app`, ▶ Story | The executor can be an automated agent. It collects on its own; when the committee pauses, its withdrawal is rejected by the validator. |
| 6 | 1:45 | README, guardrails table | Every rule has a test, and every branch ran end to end on a devnet. |

## Run it locally

Requirements: Node ≥ 22, [just](https://github.com/casey/just), Aiken 1.1, and Yaci DevKit for the devnet tests (Linux, macOS or WSL).

```bash
just build        # on-chain first, then the off-chain library that bundles the blueprint
just test         # aiken check, off-chain tests and the devnet end-to-end tests
cp web/.env.example web/.env.local   # NEXT_PUBLIC_PROVIDER_KEY: a preprod Demeter or Koios key
just frontend     # http://localhost:3000
```

To deploy your own instance, set `MNEMONIC` (a funded preprod test wallet) and `DEMETER_API_KEY` in `off-chain/.env.local`, then run `just deploy-preprod`. It launches Settings, writes the identifiers to `deployments/preprod.json` and runs the demo lifecycle; if it stops, running it again continues from the last recorded step. `just agent-demo` then runs the executor-agent story above, and `just agent` leaves the agent watching.

## Live on preprod and demo shortcuts

| Live on preprod | Demo shortcut, and why |
|---|---|
| The validator, thread tokens, committee check and Settings brake, on preprod | The sample committee is three accounts of one test wallet, so anyone can replay every signature alone. A pause between two people, each with their own wallet, was built and co-signed in the deployed app: [opened](https://preprod.cardanoscan.io/transaction/c4e505158b68279fe3dc0858e7aa546719923efbf8dcb0bdca1dae89513bc98c), [paused](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19) |
| Eight demo transactions on the first deployment (Settings launch, open, withdraw, pause, resume, a second open, its pause and its refund), the executor-agent run, and the same cycle again on each later deployment | Demo dates are minutes apart so the whole cycle fits in a session; real agreements use weeks |
| Every branch exercised on a Yaci devnet, including attempts the validator refuses (a withdrawal while paused or under the protocol brake, one member acting alone); on preprod, the agent's withdrawal while paused fails evaluation against the deployed script | Rejected attempts leave no transaction on preprod by design: the network refuses them before submission |
| The web app reads the script address with no key and builds and submits real transactions with a CIP-30 wallet; on the first deployment, an agreement [opened](https://preprod.cardanoscan.io/transaction/9645d161c0b5173b97c5f240638e1f7c1d9ded936a47ad3d32205b449251a1a5) and a milestone [withdrawn](https://preprod.cardanoscan.io/transaction/0d6165d1cb8002ea32ba598592816cefc32fd2e891cdf9e8dc1d3e81187573b4) from the deployed app with Lace | The **Sample** and **▶ Story** views add fixed example data, to show every state at a glance |

## What we learned

| Lesson | What it changed in Hitos |
|---|---|
| Everything the validator does not check is unprotected | other tokens, extra lovelace, an attached reference script and the stake part of the address were outside the first rules; the validator now asks for an enterprise address, only ADA and the thread token, the exact amount still owed and no reference script |
| One payment can count twice | each agreement counts its own inputs and tags its payouts, so one output never pays two agreements |
| The validity range is the only clock | unlock dates are checked against its start, and the withdrawal cutoff at expiry against its end |
| Reading the code as an attacker finds more than adding features | each review found something real: five deployments in three days, each recorded in the [specification](spec/hitos.md#deployments) |
| Properties over examples | fourteen rules run on random schedules, amounts and signer sets, one of them a whole lifecycle |
| The devnet and preprod do not behave the same | every change runs on both before it counts as done |

The friction we met along the way, with a suggestion for each point, is in the [developer-experience notes](docs/devex-notes.md).

## What comes next

| Next | Why |
|---|---|
| Native-token milestones | pay in stablecoins as well as ADA |
| Committee rotation | replace a member without closing the agreement |
| An indexer for agreements | the panel reads every UTxO at the script address, which does not scale to thousands |
| Partial refunds | split what is left between funder and executor after a dispute |
| Delivery checks for agents | let an oracle or a reviewer's signature gate a tranche, for agents paid per job |
| Per-milestone pause | pause one disputed milestone and let the others through |
| SDK for platforms | `connectHitos` and its [guide](docs/sdk.md) are in the repo; next is publishing it and the agreements panel to npm, so DAO and payment platforms can embed Hitos without building it from scratch |
| Joint committee | the app already suggests one member per side plus a neutral one; next is letting each party name its own member from their wallet when the agreement opens |

## Road to mainnet

The protocol runs on preprod today, and it moves to mainnet only after an independent review. The order:

| Stage | What happens | Done when |
|---|---|---|
| 1 · Audit | An independent audit of `hitos.ak`, starting from the [specification](spec/hitos.md), the guardrails table and the validator's 87 tests | the findings are fixed and the report is published in the repository |
| 2 · Guarded launch | Settings and Hitos on mainnet, with the protocol brake held by a 2-of-3 multisig instead of a test key, and small agreements only | no single key can pull the brake and every launch transaction is listed here, as preprod is today |
| 3 · First users | Grant programs and DAO treasuries that pay builders in milestones, and teams that pay agents per job | real agreements open, with their history readable in the app |
| 4 · Scale | Stablecoin milestones, an indexer for agreements and a committee service for parties without their own | the items in [What comes next](#what-comes-next) are shipped |
| 5 · Contribute back | Propose Hitos to ContractsLibrary as a building block for milestone payments: specification, Aiken validator, MeshJS builders and tests, in the library's layout | a pull request is open in the ContractsLibrary repository |

Apart from fixes the audit calls for, moving to mainnet changes the network and the keys, not the protocol: the contract, the off-chain code and the app shown here are what ships.

## Stack

Aiken 1.1 · ContractsLibrary (`contracts-library-aiken`, `@contracts-library/meshjs`) · MeshJS 2 · cardano-init 0.6.1 · Yaci DevKit · Demeter · Next.js 16 · React 19 · Tailwind CSS 4 · motion · Lenis · Vercel

## Licence

[MIT](LICENSE).
