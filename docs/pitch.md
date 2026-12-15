# Hitos · Pitch

**Paid by milestone. Paused by people.**

Milestone payments for human or automated work on Cardano: funds release on schedule, and people can stop them when something goes wrong.

**Optimistic on purpose.** In small grant programs the bottleneck is approving every payment, not fraud. So payments flow by default, and the committee handles the exceptions.

[Español](pitch.es.md) · [Business model](business-model.md) · [Live app](https://hitos-ten.vercel.app) · [README](../README.md)

## The problem

Milestone payments are the norm, but small programs have no tool for them.

| | | |
|---|---|---|
| **457M ADA** | Cardano treasury, since Feb 2026 | 30 withdrawals approved, all paid by milestone through contracts run for treasury governance. |
| **2,000+** | Catalyst proposals funded | Every one paid in tranches. Its 2026 pilot ties 60% of each grant to delivery and adoption. |
| **By hand** | Everyone else | Smaller programs and DAOs track milestones in spreadsheets. When a team vanishes, getting money back depends on trust. |

## Who we build for

*Illustrative persona, built from how Catalyst and community grant programs pay today.*

Lucía runs a 500,000 ADA grant program for 20 teams.

- **Today.** She checks deliverables in a spreadsheet, sends every tranche by hand, and chases teams that go quiet. Money already sent is gone.
- **With Hitos.** She locks the budget once. Tranches release on their dates. If a team stalls, two of her three reviewers pause the grant and the rest goes back to the program.

## How Hitos works

| Step | What happens |
|---|---|
| 1 · Lock | The funder locks the budget once, with a date and an amount per milestone. |
| 2 · Release | The executor claims each milestone once its date passes. No approval. |
| 3 · Pause | 2 of 3 committee members freeze the agreement before the next payment. |
| 4 · Resolve | The committee resumes it, or sends what is left back to the funder. |

After the expiry date, the funder can reclaim whatever is left. The global brake only stops claims: refunds and expiry always work, so funds are never trapped.

Also live on preprod: optional approval per milestone, by the funder or the committee, for programs that want to sign off each tranche. A joint committee (one reviewer per party plus a neutral one) is a setup the app already suggests.

## People or automated executors

Any executor stays inside the contract. A script, a bot or an AI agent is bounded the same way.

- **The agreement is the policy.** How much, when and to whom are fixed on chain.
- **The executor works alone.** It claims each milestone the moment it is due.
- **The contract says no.** When the committee pauses, the executor tries anyway and the validator rejects it.
- **People supervise.** The committee resumes, and the executor collects the rest.

The brake does not rely on the executor behaving. A real run is on preprod, with an agent agreement still open and paused: replay it in the [app](https://hitos-ten.vercel.app/app) with **▶ Story**.

## Why trust it

- **Built on the hackathon's official tools.** cardano-init and ContractsLibrary: the 2-of-3 committee uses the smart wallet's `members_signed`, and a protocol-wide brake reads `pause_protocol` from Settings.
- **Tested.** 87 on-chain tests of our own, 14 of them property tests over random cases, and an end-to-end run of every branch on a devnet, approval mode included.
- **Live on preprod.** Every action has run on chain, from scripts and from the app. Two of us co-signed a [real pause](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19), each from our own browser wallet. Every transaction is listed in the [README](../README.md#the-record-on-chain).
- **Attacks mapped.** Double satisfaction, fake UTxOs, time manipulation, wrong payee: each one has a defense and a test.

## Market size

All three measure value paid by milestone on Cardano, not our revenue.

| | | |
|---|---|---|
| TAM | 457M ADA (≈ USD 59M) | Withdrawals approved by Cardano's treasury since Feb 2026, all paid by milestone, plus the grant programs and DAOs it funds. Other chains are upside and are not counted. |
| SAM | 331.5M ADA | Requested by 69 vendor proposals in Intersect's 2026 budget, paid by milestone, plus the community programs that split it into small grants. |
| SOM | 31.6M ADA through Hitos by year 3 | 15M ADA from 25 programs plus 5% of the vendor flow, about 7% of the TAM. That is 750 agreements and the USD 97,500 revenue in year 3. |

1 ADA ≈ USD 0.13.

## Users and use cases

One contract, three roles:

- **Funder · pays.** Locks the budget once, and gets back what is not earned.
- **Executor · gets paid.** A team, a freelancer or an automated agent. Claims each milestone on its date.
- **Committee · protects.** Three reviewers. Two of them can pause, resume or refund.

| Customer | Use case | When |
|---|---|---|
| Grant programs and ecosystem funds | 20 grants with 3 milestones each. A stalled team is paused and the rest returns to the program. | Now |
| DAOs hiring contractors | A dev shop paid in 4 milestones, with DAO members as the committee. | Now |
| Platforms that pay automated agents | An agent paid per weekly deliverable. People can stop it, and the contract enforces it. | Now |
| Treasury vendors, then companies | Self-serve agreements for smaller withdrawals; later fiat rails for freelancers and agencies. | Next, then roadmap |

## Alternatives

| Option | Built for | Gap |
|---|---|---|
| Manual review and transfers | Any program | Slow, opaque, costs staff hours |
| SundaeSwap treasury contracts | Cardano treasury withdrawals | Governance-bound; not self-serve for a small program |
| Questbook | Grant programs on EVM chains | A multisig approves each milestone by hand |
| Sablier streams | Vesting and grants on EVM chains | Only the funder can cancel; no neutral committee |
| Web2 escrow (Escrow.com, Upwork) | Fiat freelancing | Custodial, fiat-first, platform fees |
| **Hitos** | Grant programs, DAOs, AI agents | Self-serve, non-custodial, with a committee brake |

## Business model

Open-source contract, paid services around it. We charge for people and operations, not for the code. Details in the [business model](business-model.md).

| Service | Price | What it is |
|---|---|---|
| Committee as a service | USD 50 per agreement | Vetted reviewers who sign pause, resume and refund, plus a flat USD 150 per dispute they resolve, whatever the amount. A flat dispute fee pays the reviewers for their time, never for the outcome |
| Dashboard and support | USD 200 per month | For anyone running many agreements: DAOs, grant programs, agent platforms |
| Self-serve | USD 0 | The contract is open source: anyone can use it with their own committee |

Service prices are set in USD and paid in ADA or stablecoins. Hypotheses, to be validated with a pilot. An on-chain fee is a possible future option and is not in these numbers.

## Path to profitability (illustrative)

Running costs covered from year one, with services alone. Founders' time is not counted.

| Year | Result | How |
|---|---|---|
| 1 · Services | +USD 18,500 | USD 19,500 in revenue (150 agreements × 50 + 5 plans × 200 × 12) minus USD 1,000 in running costs |
| 2 · More programs | +USD 48,500 | USD 58,500 in revenue (450 agreements × 50 + 15 plans × 200 × 12) minus USD 10,000 in costs |
| 3 · Treasury vendors | +USD 67,500 | USD 97,500 in revenue (750 agreements, including treasury vendors, × 50 + 25 plans × 200 × 12) minus USD 30,000 in costs |

Break-even: one dashboard plan or 20 agreements cover hosting and chain data. One contract serves every agreement, so each new one costs only its transaction: about 0.42 ADA (≈ USD 0.05), measured on preprod. Dispute fees are not counted.

## Road to mainnet

| Now | Next | Then | Later |
|---|---|---|---|
| Working on preprod: contract, app, committee co-signing, an automated executor, optional approval per milestone and an SDK for platforms | Audit: external review of the validator before real funds | Paying pilot: one grant program on mainnet, with a joint committee | Infrastructure: stablecoins, a legal wrapper for companies, and the SDK on npm |

**Our ask:** support to ship on mainnet, funding the audit and a guarded launch, and one grant program for a paid pilot.

## Sources

CryptoSlate, 16 Oct 2026 (30 enacted treasury withdrawals, 457.4M ADA) · projectcatalyst.io, Catalyst Pilot 2026 (2,000+ proposals; 40/40/20 payout) · Cardano Foundation, post on its vote in the Intersect 2026 budget process (69 proposals, 331.5M ADA) · SundaeSwap treasury-contracts (`vendor.ak`) · arbitrum.foundation/grants (Questbook) · sablier.com.
