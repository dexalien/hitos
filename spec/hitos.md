# Hitos: optimistic milestone payments with a dispute pause

A funder locks ADA for an executor, split into milestones with unlock dates. The executor withdraws each tranche on its own once its date has passed. If something goes wrong, a committee can pause the agreement before the next tranche, then resume it or refund the funder. If nobody acts, the funder recovers what is left after the expiry date.

## Parties

| Role | Can do |
|---|---|
| Funder | Fund; Expire after `expire_at`; Approve the next milestone (approval mode) |
| Executor | Withdraw the next milestone after its `unlock_at` while the agreement is active |
| Committee (`threshold` of `members`) | Pause, Resume, Refund; Approve the next milestone (approval mode) |
| Protocol operator | Pauses every agreement at once through the contracts-library Settings `pause_protocol` flag |

## Types

The first deployment had the datum without the two approval fields and an `Action` without `Approve`; later deployments have both (see [Deployments](#deployments)).

```aiken
pub type Milestone {
  amount: Int,      // lovelace
  unlock_at: Int,   // POSIX ms
}

pub type Status {
  Active
  Paused
}

pub type HitosDatum {
  funder: VerificationKeyHash,
  executor: VerificationKeyHash,
  members: List<VerificationKeyHash>,
  threshold: Int,
  milestones: List<Milestone>,   // remaining, ordered by unlock_at
  expire_at: Int,                // POSIX ms
  status: Status,
  require_approval: Bool,        // approval mode, fixed when the agreement opens
  next_approved: Bool,           // the next milestone is approved (approval mode only)
}

pub type Action {
  Withdraw
  Approve
  Pause
  Resume
  Refund
  Expire
}
```

## Validator

One Aiken validator, `hitos`, with two handlers and one hash: the `mint` handler is the policy of the thread tokens and the `spend` handler guards the agreements at the same script's address. It is parameterised by the Settings NFT (`settings_policy`, `settings_token_name`), read as a reference input with `protocol_settings.read`.

- **Open** (mint): the redeemer names a seed `OutputReference` that the transaction must spend. The token name is `blake2b_256(cbor(seed))`, so each token is unique. Exactly one token is minted, and it goes to the script's enterprise address with a well-formed datum: amounts > 0, dates strictly ascending, `expire_at` after the last date, 1 ≤ `threshold` ≤ distinct members, every key 28 bytes, status `Active`, `next_approved` false, and exactly the sum of the milestones in lovelace. The output holds only lovelace and the thread token, and carries no reference script.
- **Close** (mint): burning only. The spend handler decides when an agreement closes.

Composed from ContractsLibrary: the Settings read and the committee check (`contracts_library/smart_wallet/checks.members_signed(members, threshold, extra_signatories)`). The Settings flag is a single global UTxO and each change takes two transactions (propose, then apply), so it acts as the protocol-wide brake; disputes on one agreement use `status` in the datum.

## Rules per action

Every spend first checks that the input holds exactly one thread token and that it is the only input of this script in the transaction (counted by payment credential). Payouts to the executor and refunds to the funder count only outputs tagged with the agreement's thread-token name as inline datum.

| Action | Signed by | Time | Checks |
|---|---|---|---|
| Withdraw | executor | validity range starts at or after the first milestone's `unlock_at` and ends at or before `expire_at` | status `Active`; Settings not paused; in approval mode, `next_approved`; tagged payout to the executor ≥ `amount`; if milestones remain, exactly one output back at the address holding only lovelace and the token, exactly input − `amount` in lovelace, no reference script, and the datum without the first milestone (and `next_approved` false); if it was the last one, the token is burned |
| Approve | funder, or `threshold` members | — | `require_approval`; `next_approved` false → true; status `Active`; continuation with exactly the same lovelace and the token, no reference script; every other datum field unchanged |
| Pause | `threshold` members | — | status `Active` → `Paused`; continuation as in Approve; every other datum field unchanged |
| Resume | `threshold` members | — | status `Paused` → `Active`; otherwise as Pause |
| Refund | `threshold` members | — | status `Paused`; tagged payout to the funder ≥ everything the agreement holds; token burned |
| Expire | funder | validity range starts after `expire_at` | token burned. The funder signs, so they choose where the value goes; the off-chain code pays it to the funder explicitly |

In approval mode, Withdraw needs `next_approved`, and its continuation sets it back to false, so each milestone needs its own approval.

## Attacks and defences

| Attack | Defence |
|---|---|
| Double satisfaction | One input of this script per transaction, counted by payment credential (stake part ignored); payouts tagged with the thread-token name, so within this deployment one output can never pay two agreements |
| Fake UTxO at the script address | Only UTxOs holding exactly one thread token are agreements |
| Time manipulation | Unlock dates and the funder's expiry use the lower bound of the validity range, and the withdrawal cutoff at `expire_at` uses the upper bound; an unbounded side is refused |
| Altered continuation datum | The expected datum is rebuilt and compared whole |
| Tranche or refund to the wrong address | Payouts are checked against `executor` and `funder`, and must carry the tag |
| Committee keeping part of a refund | Refund must return everything the agreement holds, not only the milestones |
| Withdraw during a dispute | `status` must be `Active` and Settings `pause_protocol` must be false |
| Agreement at a stake variant of the address | Open requires the enterprise script address |
| Other assets slipped into an agreement | Open and every continuation hold only lovelace and the thread token |
| Value riding above the schedule | Open and every continuation hold exactly the sum of the remaining milestones |
| A reference script attached to the agreement | Refused at Open and in every continuation |
| Executor racing the funder after expiry | A withdrawal's validity range must end by `expire_at`; from then on only the funder acts |

By design, after `expire_at` the funder can recover what is left whatever the status: expiry is the funder's last word. A tranche that was due but not withdrawn by then, including while a pause or the protocol brake was on, goes back to the funder; the off-chain code asks for at least an hour between the last milestone and the expiry. An agreement holds exactly the sum of its remaining milestones at every step, so the last withdrawal takes the last milestone and nothing else.

## Deployments

Agreements opened on earlier deployments keep working: the off-chain library rebuilds each one from its compiled code and acts on it with its own rules. v1 and v2 predate the payout tags, so one of their agreements can be refunded together with another agreement in one transaction; v1 to v3 predate the ADA-only value and the withdrawal cutoff at expiry; v1 to v4 accept more lovelace than the milestones add up to. New agreements open only on v5, and on mainnet the library serves v5 alone.

| Version | What changed |
|---|---|
| 1 | First deployment: datum without the approval fields |
| 2 | Approval mode (`require_approval`, `next_approved`, `Approve`) |
| 3 | Payout tags, input count by payment credential, whole-value refund, enterprise address and key-length checks at Open |
| 4 | Only lovelace and the thread token in an agreement; withdrawals must end by `expire_at` |
| 5 | Exactly the sum of the remaining milestones at Open and in every continuation; no reference script on the agreement's output |
