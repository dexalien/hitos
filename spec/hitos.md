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

The first deployment had the datum without the two approval fields and an `Action` without `Approve`; the current one (v2) adds them. The off-chain library reads and acts on both.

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

## Validators

- `agreement` (mint, one-shot): mints the thread token that identifies one agreement. Parameterised by an `OutputReference` that must be spent, so the token is unique. Burned when the agreement closes.
- `hitos` (spend): parameterised by the thread-token policy and by the Settings NFT (`settings_policy`, `settings_token_name`), read as a reference input with `protocol_settings.read`.

Composed from ContractsLibrary: the Settings read (`contracts_library/settings/utils.get_settings_datum`) and the committee check (`contracts_library/smart_wallet/checks.members_signed(members, threshold, extra_signatories)`). The Settings flag is a single global UTxO and each change takes two transactions (propose, then apply), so it acts as the protocol-wide brake; disputes on one agreement use `status` in the datum.

## Rules per action

| Action | Signed by | Time | Checks |
|---|---|---|---|
| Withdraw | executor | validity range starts at or after the first milestone's `unlock_at` | status `Active`; Settings not paused; executor receives ≥ `amount`; if milestones remain, one continuation output at the same address with the thread token, value = input − `amount` and datum = input datum with the first milestone removed; if it was the last one, the thread token is burned |
| Approve | funder, or `threshold` members | — | `require_approval`; `next_approved` false → true; status `Active`; continuation with the same value and token; every other datum field unchanged |
| Pause | `threshold` members | — | status `Active` → `Paused`; continuation with the same value and token; every other datum field unchanged |
| Resume | `threshold` members | — | status `Paused` → `Active`; otherwise as Pause |
| Refund | `threshold` members | — | status `Paused`; funder receives the whole locked value; thread token burned |
| Expire | funder | validity range starts after `expire_at` | funder receives the whole locked value; thread token burned |

Fund is not validated by `hitos`: the `agreement` policy checks at mint time that the token goes to the `hitos` address with a well-formed datum (amounts > 0, dates ascending, `expire_at` after the last date, 1 ≤ `threshold` ≤ number of members, and `next_approved` false).

In approval mode, Withdraw also needs `next_approved`, and its continuation sets it back to false, so each milestone needs its own approval.

## Attacks and defences

| Attack | Defence |
|---|---|
| Double satisfaction | Exactly one input from the `hitos` address per transaction |
| Fake UTxO at the script address | Only UTxOs holding the thread token are valid agreements |
| Time manipulation | Decisions use the lower bound of the validity range, never the upper |
| Altered continuation datum | The expected datum is rebuilt and compared whole |
| Tranche to the wrong address | The payment is checked against `executor` |
| Withdraw during a dispute | `status` must be `Active` and Settings `pause_protocol` must be false |

## Delivery steps

1. Fund + Withdraw (`members = [supervisor]`, `threshold = 1`), with tests for continuation and validity range.
2. Pause / Resume, plus the rejected withdraw while paused (per agreement and through Settings).
3. Committee 2 of 3, Refund and Expire.
