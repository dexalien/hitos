# Hitos · Business model

**Paid by milestone. Paused by people.**

[Español](business-model.es.md) · [Pitch](pitch.md) · [Live app](https://hitos-ten.vercel.app) · [README](../README.md)

## Executive summary

Hitos releases milestone payments on Cardano on their dates and lets a committee of people stop them when something goes wrong. It works for human work and for automated executors, AI agents included. The contract is open source; the business is the services around it. It is optimistic on purpose: in small programs the bottleneck is approving every payment, not fraud, so payments flow by default and the committee handles the exceptions. Running costs are covered from the first year.

| | |
|---|---|
| **+USD 18,500** | Year 1 result, from services alone |
| **1 plan** | Break-even on running costs (or 20 agreements) |
| **+USD 67,500** | Year 3 result, from services alone |
| **457M ADA** | Approved by Cardano's treasury since Feb 2026, paid by milestone |

Long-term goal: be the infrastructure others use to pay by milestone. Figures marked as hypotheses (H) will be validated with a pilot program; the rest have a source listed at the end.

## 1 · Market, users and use cases

Paying by milestone is already the rule on Cardano: what is missing is a tool for small programs. The funder pays, since it puts up the funds and carries the risk.

### Market size

| Size | What it measures |
|---|---|
| TAM · 457M ADA (≈ USD 59M) paid by milestone | 30 withdrawals approved by Cardano's treasury since February 2026, all paid by milestone, plus the grant programs and DAOs it funds. Catalyst funded more than 2,000 proposals in tranches. Other chains are upside and are not counted. |
| SAM · 331.5M ADA requested by 69 proposals | Intersect's 2026 budget for treasury vendors, paid by milestone, and the community programs that split it into small grants. |
| SOM · 31.6M ADA through Hitos in year 3 | 15M ADA from 25 programs and 5% of the vendor flow, about 7% of the TAM. That is 750 agreements and the USD 97,500 in year-3 revenue. |

All three measure value paid by milestone, not our revenue. Catalyst had no regular rounds in 2026: its 2026 pilot (12 teams) pays 40% up front and 60% on delivery and adoption.

### Users: one contract, three roles

| Role | What it does |
|---|---|
| Funder · pays | Locks the budget once and gets back what was not earned. Our customer. |
| Executor · gets paid | A team, a freelancer or an automated agent. Claims each milestone on its date, without asking. |
| Committee · protects | Three reviewers; two can pause, resume or refund the funder. We offer it as a service to anyone without one. |

### Customers and use cases

| Priority | Customer | Use case |
|---|---|---|
| Now | Grant programs and ecosystem funds | 20 grants with 3 milestones each. If a team stalls, it is paused and the rest returns to the program. |
| Now | DAOs hiring contractors | A dev shop paid in 4 milestones, with DAO members as the committee. |
| Now | Platforms that pay automated agents | An agent paid per weekly deliverable. Tested end to end from the app: the committee paused, the validator rejected the agent's claim, and after the resume it collected on its own. |
| Next | Treasury vendors | Self-serve agreements for small withdrawals, without going through treasury governance. |
| Roadmap | Traditional companies | Freelancers and agencies, with fiat rails and a legal framework. |

**Typical customer (illustrative):** Lucía runs a 500,000 ADA grant program for 20 teams. Today she tracks deliverables in a spreadsheet and sends every payment by hand. With Hitos she locks the budget once, tranches release on their dates, and if a team stops, two of her three reviewers pause the agreement and the rest goes back to the program.

## 2 · How the money moves

One contract serves every agreement. Money comes in once and can only leave to two places: to the executor, for what it earned, or back to the funder, for what was not earned. The committee and the global brake sign and stop, but never move ADA. Hitos never holds custody of the funds.

| Action | Who signs | What happens to the money |
|---|---|---|
| ① Lock | Funder | Deposits the budget in the contract, with an amount and a date per milestone. |
| ② Claim | Executor (person or agent) | Withdraws a tranche whose date has passed. Nobody approves it. |
| ③ Pause · Resume | 2 of 3 committee members | Moves no ADA: freezes or releases the agreement's claims. |
| ④ Refund | 2 of 3 committee members | What is left goes back to the funder. What was claimed stays claimed. |
| ⑤ Expire | Funder | After the expiry date, recovers whatever is left. |

The global brake (Settings `pause_protocol`) only blocks claims: with the brake on, refund and expiry keep working, so funds are never trapped.

## 3 · Pricing

Services are priced in USD and paid in ADA or stablecoins: costs are in dollars, so profitability does not depend on the ADA price (USD 0.25 in October, 0.13 in December 2026).

| Service | Price | What it includes |
|---|---|---|
| Committee as a service | USD 50 per agreement (H) | Vetted arbiters who sign pause, resume and refund. Plus a flat USD 150 per dispute they resolve, whatever the amount: they are paid for their time, never for the outcome. |
| Dashboard with support | USD 200 per month (H) | Multi-agreement panel, reports for the DAO and milestone templates, for anyone running many agreements. |
| Self-serve | USD 0 | Open-source contract: anyone can use it with their own committee. We charge for people and operations, not for the code. |

**Price check:** Lucía, with 20 agreements and the dashboard, pays about USD 3,400 a year on a program of about USD 65,000. That is around 5%.

## 4 · Why now and why us

| Advantage | Evidence |
|---|---|
| Works today | Contract on preprod: every action has run on chain, from scripts and from the app with a browser wallet, including a [pause co-signed by two people](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19). Every transaction is in the [README](../README.md#the-record-on-chain). |
| Official tools | Born from cardano-init; the 2-of-3 committee uses `members_signed` and the global brake uses ContractsLibrary's Settings. |
| Verifiable security | 80 on-chain tests of our own, 10 of them property tests, and an end-to-end run of every branch on a devnet, approval mode included; every known attack has a defense and a test. |
| Near-zero marginal cost | One contract serves 10 or 10,000 agreements: each new agreement costs only its transaction. |

## 5 · Path to profitability (H)

Covers running costs from year 1, with services alone. Founders' time is not counted.

| Year | What drives it | Revenue | Costs | Result |
|---|---|---|---|---|
| 1 | Services: 150 agreements × USD 50 and 5 plans × USD 200 × 12 | USD 19,500 | USD 1,000 | +USD 18,500 |
| 2 | 450 agreements × USD 50 and 15 plans × USD 200 × 12 | USD 58,500 | USD 10,000 | +USD 48,500 |
| 3 | 750 agreements (including treasury vendors) × USD 50 and 25 plans × USD 200 × 12 | USD 97,500 | USD 30,000 | +USD 67,500 |

Break-even: 1 plan or 20 agreements cover hosting and chain data. Costs: hosting, chain data (Koios or Demeter) and support, growing to a part-time team. Founders' time is not included. The audit is a one-off cost, funded by mainnet support rather than revenue. Dispute fees are not counted. An on-chain fee remains a future option and is not in these numbers.

## 6 · Road to mainnet and our ask

| Now | Next | Then | Later |
|---|---|---|---|
| Preprod: contract, app, committee co-signing, an automated executor, optional approval per milestone and an SDK for platforms | Audit: external review of the validator before real funds | Paying pilot: one grant program on mainnet, with a joint committee | Infrastructure: stablecoins, a legal wrapper for companies and the SDK on npm |

**Our ask:** the Cardano Foundation's support to bring Hitos to mainnet, funding the audit and a launch with small amounts, and one grant program for a paid pilot.

## 7 · Competition and risks

### Competitive landscape

| Alternative | Built for | How Hitos differs |
|---|---|---|
| Manual payments | Any program | Slow, opaque and costs staff hours. |
| SundaeSwap treasury-contracts | Cardano treasury withdrawals | Pays by milestone and pauses a single milestone, bound to treasury governance. Hitos is self-serve, pauses the whole agreement and supports automated executors: a different audience. |
| Web2 escrow (Escrow.com, Upwork) | Fiat freelancing | Custodial, fiat-first, with platform fees. |

### Risks and mitigation

| Risk | Mitigation |
|---|---|
| ADA volatility | Service prices set in USD; stablecoins (USDM, USDA) on the roadmap. |
| A committee that colludes against a party | What was claimed stays claimed; the committee can only stop, or return what is left to the funder. And the committee is written into the agreement when it opens. |
| A global brake that traps funds | It cannot: it only blocks claims. The committee can still refund and the funder can still recover at expiry, with a test for each case. |
| Slow adoption by programs | Entry through small programs with a paid pilot; near-zero marginal cost allows low prices. |

## Sources

- Cardano treasury, 30 withdrawals approved for 457.4M ADA (Feb–Oct 2026): CryptoSlate, 16 October 2026.
- Catalyst, more than 2,000 proposals funded and 2026 pilot (40/40/20): projectcatalyst.io, blog post of 24 September 2026.
- Intersect 2026 budget, 69 proposals and 331.5M ADA requested: Cardano Foundation, post on its vote in the budget process.
- SundaeSwap treasury-contracts: github.com/SundaeSwap-finance/treasury-contracts (`validators/vendor.ak`).
- ADA price: ≈ USD 0.13, December 2026.
