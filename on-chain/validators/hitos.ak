use aiken/cbor
use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash, blake2b_256}
use aiken/fuzz
use aiken/interval.{Finite}
use aiken/primitive/bytearray
use cardano/address.{Address, Inline, Script, VerificationKey}
use cardano/assets.{AssetName, Assets, PolicyId, lovelace_of, quantity_of}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, ValidityRange,
}
use contracts_library/smart_wallet/checks.{members_signed}
use helpers
use hitos/types.{
  Action, Active, Approve, Close, Expire, HitosDatum, Milestone, MintAction,
  Open, Pause, Paused, Refund, Resume, Withdraw,
}
use protocol_settings

// Optimistic milestone payments with a dispute pause.
//
// One script, two handlers, one hash: the `mint` handler is the policy of the
// thread tokens and the `spend` handler guards the agreements at the same
// script's address. Each agreement is one UTxO holding its thread token and a
// `HitosDatum`. The contracts-library Settings UTxO, read as a reference input,
// is the protocol-wide brake: while `pause_protocol` is true nobody withdraws.

validator hitos(settings_policy: PolicyId, settings_token_name: AssetName) {
  mint(rdmr: MintAction, policy_id: PolicyId, tx: Transaction) {
    let minted = tx.mint |> assets.tokens(policy_id) |> dict.to_pairs()
    when rdmr is {
      Open { seed } -> {
        let token_name = thread_token_name(seed)
        expect [Pair(name, 1)] = minted
        expect Some(_) = list.find(
          tx.inputs,
          fn(input) { input.output_reference == seed },
        )
        // The token goes to this script's address, with a well-formed datum
        // and enough lovelace to pay every milestone.
        expect [output] = list.filter(
          tx.outputs,
          fn(output) { quantity_of(output.value, policy_id, token_name) == 1 },
        )
        // An enterprise address: every agreement lives at the one address the
        // spend handler counts inputs against and the off-chain code lists.
        expect output.address == Address(Script(policy_id), None)
        expect InlineDatum(raw) = output.datum
        expect datum: HitosDatum = raw
        and {
          name == token_name,
          output.reference_script == None,
          well_formed(datum),
          // Only ADA and the thread token: the rules track lovelace, so any
          // other asset would sit outside them.
          only_ada_and_token(output.value, policy_id, token_name),
          // Exactly the sum of the milestones: nothing rides above the schedule.
          lovelace_of(output.value) == total(datum.milestones),
        }
      }
      // Burning is always allowed: a token can only be burned by spending the
      // agreement that holds it, and the spend handler decides when.
      Close -> list.all(minted, fn(Pair(_, qty)) { qty < 0 })
    }
  }

  spend(
    datum: Option<HitosDatum>,
    rdmr: Action,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum
    expect Some(own_input) = transaction.find_input(tx.inputs, own_ref)
    let own_address = own_input.output.address
    expect Script(own_hash) = own_address.payment_credential
    // Only UTxOs holding exactly one thread token are agreements.
    expect [Pair(token_name, 1)] = own_input.output.value
      |> assets.tokens(own_hash)
      |> dict.to_pairs()
    // Double satisfaction: one agreement of this script per transaction,
    // whatever the stake part of the address. Payouts are also tagged with
    // the thread-token name (see `paid_to`), so an output can only ever pay
    // the agreement it names.
    expect
      list.count(
        tx.inputs,
        fn(input) {
          input.output.address.payment_credential == Script(own_hash)
        },
      ) == 1
    let in_lovelace = lovelace_of(own_input.output.value)
    let committee_signed = members_signed(
      datum.members,
      datum.threshold,
      tx.extra_signatories,
    )
    when rdmr is {
      Withdraw -> {
        expect [milestone, ..rest] = datum.milestones
        let settings = protocol_settings.read(
          tx,
          settings_policy,
          settings_token_name,
        )
        let closes_out = when rest is {
          [] -> burns(tx, own_hash, token_name)
          _ ->
            continues(
              tx,
              own_address,
              own_hash,
              token_name,
              HitosDatum { ..datum, milestones: rest, next_approved: False },
              in_lovelace - milestone.amount,
            )
        }
        and {
          datum.status == Active,
          !datum.require_approval || datum.next_approved,
          !settings.pause_protocol,
          signed_by(tx, datum.executor),
          starts_at_or_after(tx.validity_range, milestone.unlock_at),
          // Withdrawals close at expiry: from then on only the funder acts.
          ends_at_or_before(tx.validity_range, datum.expire_at),
          paid_to(tx, datum.executor, token_name) >= milestone.amount,
          closes_out,
        }
      }
      // Approval mode: the committee or the funder approves the next milestone.
      Approve -> and {
          datum.require_approval,
          !datum.next_approved,
          datum.status == Active,
          committee_signed || signed_by(tx, datum.funder),
          continues(
            tx,
            own_address,
            own_hash,
            token_name,
            HitosDatum { ..datum, next_approved: True },
            in_lovelace,
          ),
        }
      Pause -> and {
          datum.status == Active,
          committee_signed,
          continues(
            tx,
            own_address,
            own_hash,
            token_name,
            HitosDatum { ..datum, status: Paused },
            in_lovelace,
          ),
        }
      Resume -> and {
          datum.status == Paused,
          committee_signed,
          continues(
            tx,
            own_address,
            own_hash,
            token_name,
            HitosDatum { ..datum, status: Active },
            in_lovelace,
          ),
        }
      Refund -> and {
          datum.status == Paused,
          committee_signed,
          // Everything the agreement holds goes back, not only the milestones.
          paid_to(tx, datum.funder, token_name) >= in_lovelace,
          burns(tx, own_hash, token_name),
        }
      Expire -> and {
          signed_by(tx, datum.funder),
          starts_at_or_after(tx.validity_range, datum.expire_at + 1),
          burns(tx, own_hash, token_name),
        }
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------- HELPERS ----------------------------------

pub fn thread_token_name(seed: OutputReference) -> AssetName {
  blake2b_256(cbor.serialise(seed))
}

fn total(milestones: List<Milestone>) -> Int {
  list.foldl(milestones, 0, fn(m, acc) { acc + m.amount })
}

/// Amounts positive, dates strictly ascending, expiry after the last date and a
/// reachable committee threshold.
pub fn well_formed(datum: HitosDatum) -> Bool {
  let ascending = list.foldl(
    datum.milestones,
    Some(-1),
    fn(m, prev) {
      when prev is {
        Some(p) ->
          if m.amount > 0 && m.unlock_at > p {
            Some(m.unlock_at)
          } else {
            None
          }
        None -> None
      }
    },
  )
  expect Some(last) = ascending
  let is_key = fn(k: VerificationKeyHash) { bytearray.length(k) == 28 }
  and {
    datum.milestones != [],
    is_key(datum.funder),
    is_key(datum.executor),
    list.all(datum.members, is_key),
    datum.expire_at > last,
    datum.threshold > 0,
    datum.threshold <= list.length(list.unique(datum.members)),
    datum.status == Active,
    !datum.next_approved,
  }
}

fn signed_by(tx: Transaction, key: VerificationKeyHash) -> Bool {
  list.has(tx.extra_signatories, key)
}

/// Time decisions use the lower bound of the validity range only.
fn starts_at_or_after(range: ValidityRange, point: Int) -> Bool {
  when range.lower_bound.bound_type is {
    Finite(start) -> start >= point
    _ -> False
  }
}

/// The validity range ends no later than `point`, so the transaction cannot be
/// valid after it.
fn ends_at_or_before(range: ValidityRange, point: Int) -> Bool {
  when range.upper_bound.bound_type is {
    Finite(end) -> end <= point
    _ -> False
  }
}

/// The value holds lovelace and exactly one thread token, nothing else.
fn only_ada_and_token(
  value: Assets,
  policy: PolicyId,
  token_name: AssetName,
) -> Bool {
  assets.without_lovelace(value) == assets.from_asset(policy, token_name, 1)
}

/// Lovelace paid to `key` in outputs tagged with this agreement's thread-token
/// name as inline datum. The tag ties each payout to one agreement.
fn paid_to(
  tx: Transaction,
  key: VerificationKeyHash,
  token_name: AssetName,
) -> Int {
  let tag: Data = token_name
  list.foldl(
    tx.outputs,
    0,
    fn(output, acc) {
      if and {
        output.address.payment_credential == VerificationKey(key),
        output.datum == InlineDatum(tag),
      } {
        acc + lovelace_of(output.value)
      } else {
        acc
      }
    },
  )
}

fn burns(tx: Transaction, policy: PolicyId, token_name: AssetName) -> Bool {
  quantity_of(tx.mint, policy, token_name) == -1
}

/// Exactly one output back at the agreement's address, holding the thread
/// token, exactly `lovelace`, and exactly `expected` as inline datum.
fn continues(
  tx: Transaction,
  own_address: Address,
  policy: PolicyId,
  token_name: AssetName,
  expected: HitosDatum,
  lovelace: Int,
) -> Bool {
  expect [output] = list.filter(
    tx.outputs,
    fn(output) { output.address == own_address },
  )
  expect InlineDatum(raw) = output.datum
  let expected_data: Data = expected
  and {
    only_ada_and_token(output.value, policy, token_name),
    lovelace_of(output.value) == lovelace,
    // No reference script riding along: it would raise every later fee.
    output.reference_script == None,
    raw == expected_data,
  }
}

// ----------------------------------- TESTS -----------------------------------
// -----------------------------------------------------------------------------

const t_hash = #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

const t_funder = #"f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0"

const t_executor = #"e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0"

const t_m1 = #"a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1"

const t_m2 = #"a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2"

const t_m3 = #"a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3"

const t_seed =
  OutputReference {
    transaction_id: #"5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed5eed",
    output_index: 0,
  }

const t_ref =
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }

fn t_token() -> AssetName {
  thread_token_name(t_seed)
}

fn t_script() -> Address {
  address.from_script(t_hash)
}

fn t_datum(milestones: List<Milestone>, status) -> HitosDatum {
  HitosDatum {
    funder: t_funder,
    executor: t_executor,
    members: [t_m1, t_m2, t_m3],
    threshold: 2,
    milestones,
    expire_at: 10_000,
    status,
    require_approval: False,
    next_approved: False,
  }
}

/// An agreement in approval mode; `approved` says whether the next milestone is.
fn t_adatum(milestones: List<Milestone>, approved: Bool) -> HitosDatum {
  HitosDatum {
    ..t_datum(milestones, Active),
    require_approval: True,
    next_approved: approved,
  }
}

fn two_milestones() -> List<Milestone> {
  [
    Milestone { amount: 10_000_000, unlock_at: 1_000 },
    Milestone { amount: 20_000_000, unlock_at: 2_000 },
  ]
}

fn agreement_output(datum: HitosDatum, lovelace: Int) -> Output {
  Output {
    address: t_script(),
    value: assets.from_lovelace(lovelace) |> assets.add(t_hash, t_token(), 1),
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

/// A payout to `key`, tagged with the test agreement's thread-token name.
fn pay(key: VerificationKeyHash, lovelace: Int) -> Output {
  let tag: Data = t_token()
  Output {
    address: address.from_verification_key(key),
    value: assets.from_lovelace(lovelace),
    datum: InlineDatum(tag),
    reference_script: None,
  }
}

/// A payout to `key` with no tag.
fn pay_untagged(key: VerificationKeyHash, lovelace: Int) -> Output {
  Output { ..pay(key, lovelace), datum: transaction.NoDatum }
}

fn spend_tx(
  input: HitosDatum,
  in_lovelace: Int,
  outputs: List<Output>,
  signers: List<VerificationKeyHash>,
  start: Int,
  burn: Bool,
) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [
      Input {
        output_reference: t_ref,
        output: agreement_output(input, in_lovelace),
      },
    ],
    outputs,
    extra_signatories: signers,
    // Valid for one second from `start`: withdrawals need an upper bound.
    validity_range: interval.between(start, start + 1_000),
    mint: if burn {
      assets.from_asset(t_hash, t_token(), -1)
    } else {
      assets.zero
    },
  }
    |> helpers.with_settings(False)
}

fn run(datum: HitosDatum, action: Action, tx: Transaction) -> Bool {
  hitos.spend(
    helpers.test_settings_policy,
    helpers.test_settings_token_name,
    Some(datum),
    action,
    t_ref,
    tx,
  )
}

fn first_withdraw_tx(continuation: HitosDatum, cont_lovelace: Int, start: Int) {
  spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [pay(t_executor, 10_000_000), agreement_output(continuation, cont_lovelace)],
    [t_executor],
    start,
    False,
  )
}

fn rest() -> List<Milestone> {
  [Milestone { amount: 20_000_000, unlock_at: 2_000 }]
}

// Withdraw ---------------------------------------------------------------------

test withdraw_first_milestone() {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000),
  )
}

test withdraw_before_unlock_fails() fail {
  let d = t_datum(two_milestones(), Active)
  run(d, Withdraw, first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 999))
}

test withdraw_without_executor_signature_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = Transaction {
    ..first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000),
    extra_signatories: [t_funder],
  }
  run(d, Withdraw, tx)
}

test withdraw_while_agreement_paused_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Paused), 20_000_000, 1_000),
  )
}

test withdraw_while_protocol_paused_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
    |> helpers.with_settings(True)
  run(d, Withdraw, tx)
}

test withdraw_with_altered_datum_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let altered = HitosDatum { ..t_datum(rest(), Active), executor: t_funder }
  run(d, Withdraw, first_withdraw_tx(altered, 20_000_000, 1_000))
}

test withdraw_taking_more_than_the_milestone_fails() fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Active), 19_999_999, 1_000),
  )
}

test withdraw_without_settings_reference_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = Transaction {
    ..first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000),
    reference_inputs: [],
  }
  run(d, Withdraw, tx)
}

test withdraw_last_milestone_burns_token() {
  let d = t_datum(rest(), Active)
  let tx = spend_tx(
    d,
    20_000_000,
    [pay(t_executor, 20_000_000)],
    [t_executor],
    2_000,
    True,
  )
  run(d, Withdraw, tx)
}

test withdraw_last_milestone_without_burn_fails() fail {
  let d = t_datum(rest(), Active)
  let tx = spend_tx(
    d,
    20_000_000,
    [pay(t_executor, 20_000_000)],
    [t_executor],
    2_000,
    False,
  )
  run(d, Withdraw, tx)
}

test double_satisfaction_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  let second = Input {
    output_reference: OutputReference { ..t_ref, output_index: 1 },
    output: agreement_output(d, 30_000_000),
  }
  run(d, Withdraw, Transaction { ..tx, inputs: [second, ..tx.inputs] })
}

test fake_agreement_without_token_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  let fake = Input {
    output_reference: t_ref,
    output: Output {
      ..agreement_output(d, 30_000_000),
      value: assets.from_lovelace(30_000_000),
    },
  }
  run(d, Withdraw, Transaction { ..tx, inputs: [fake] })
}

// Approval mode ------------------------------------------------------------------

fn approve_tx(from: HitosDatum, to: HitosDatum, signers) {
  spend_tx(
    from,
    30_000_000,
    [agreement_output(to, 30_000_000)],
    signers,
    0,
    False,
  )
}

test approve_by_two_of_three() {
  let d = t_adatum(two_milestones(), False)
  run(d, Approve, approve_tx(d, t_adatum(two_milestones(), True), [t_m1, t_m2]))
}

test approve_by_funder() {
  let d = t_adatum(two_milestones(), False)
  run(d, Approve, approve_tx(d, t_adatum(two_milestones(), True), [t_funder]))
}

test approve_by_one_member_fails() fail {
  let d = t_adatum(two_milestones(), False)
  run(d, Approve, approve_tx(d, t_adatum(two_milestones(), True), [t_m1]))
}

test approve_by_executor_fails() fail {
  let d = t_adatum(two_milestones(), False)
  run(d, Approve, approve_tx(d, t_adatum(two_milestones(), True), [t_executor]))
}

test approve_without_approval_mode_fails() fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Approve,
    approve_tx(d, HitosDatum { ..d, next_approved: True }, [t_funder]),
  )
}

test approve_twice_fails() fail {
  let d = t_adatum(two_milestones(), True)
  run(d, Approve, approve_tx(d, d, [t_funder]))
}

test approve_while_paused_fails() fail {
  let d = HitosDatum { ..t_adatum(two_milestones(), False), status: Paused }
  run(
    d,
    Approve,
    approve_tx(d, HitosDatum { ..d, next_approved: True }, [t_funder]),
  )
}

test approve_changing_the_schedule_fails() fail {
  let d = t_adatum(two_milestones(), False)
  run(d, Approve, approve_tx(d, t_adatum(rest(), True), [t_funder]))
}

fn approved_withdraw_tx(from: HitosDatum, to: HitosDatum) {
  spend_tx(
    from,
    30_000_000,
    [pay(t_executor, 10_000_000), agreement_output(to, 20_000_000)],
    [t_executor],
    1_000,
    False,
  )
}

test withdraw_approved_milestone() {
  let d = t_adatum(two_milestones(), True)
  run(d, Withdraw, approved_withdraw_tx(d, t_adatum(rest(), False)))
}

test withdraw_unapproved_milestone_fails() fail {
  let d = t_adatum(two_milestones(), False)
  run(d, Withdraw, approved_withdraw_tx(d, t_adatum(rest(), False)))
}

test withdraw_keeping_the_approval_fails() fail {
  let d = t_adatum(two_milestones(), True)
  run(d, Withdraw, approved_withdraw_tx(d, t_adatum(rest(), True)))
}

// Pause, Resume, Refund ---------------------------------------------------------

fn status_tx(from, to, signers) {
  spend_tx(
    t_datum(two_milestones(), from),
    30_000_000,
    [agreement_output(t_datum(two_milestones(), to), 30_000_000)],
    signers,
    0,
    False,
  )
}

test pause_by_two_of_three() {
  run(
    t_datum(two_milestones(), Active),
    Pause,
    status_tx(Active, Paused, [t_m1, t_m3]),
  )
}

test pause_by_one_member_fails() fail {
  run(
    t_datum(two_milestones(), Active),
    Pause,
    status_tx(Active, Paused, [t_m1]),
  )
}

test pause_by_executor_fails() fail {
  run(
    t_datum(two_milestones(), Active),
    Pause,
    status_tx(Active, Paused, [t_executor, t_funder]),
  )
}

test resume_by_two_of_three() {
  run(
    t_datum(two_milestones(), Paused),
    Resume,
    status_tx(Paused, Active, [t_m2, t_m3]),
  )
}

test refund_while_paused() {
  let d = t_datum(two_milestones(), Paused)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_m1, t_m2],
    0,
    True,
  )
  run(d, Refund, tx)
}

// The protocol brake holds withdrawals only: it never traps funds.
test refund_while_protocol_paused() {
  let d = t_datum(two_milestones(), Paused)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_m1, t_m2],
    0,
    True,
  )
    |> helpers.with_settings(True)
  run(d, Refund, tx)
}

test refund_while_active_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_m1, t_m2],
    0,
    True,
  )
  run(d, Refund, tx)
}

test refund_to_someone_else_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_m1, 30_000_000)],
    [t_m1, t_m2],
    0,
    True,
  )
  run(d, Refund, tx)
}

// Hardening: payouts, double satisfaction, and every negative path ------------

/// The test script's address with a stake part: same payment credential.
fn t_staked_script() -> Address {
  Address {
    payment_credential: Script(t_hash),
    stake_credential: Some(Inline(VerificationKey(t_m1))),
  }
}

/// A second agreement of the same script, at a stake variant of its address.
fn second_agreement(d: HitosDatum, lovelace: Int) -> Input {
  let other: AssetName = #"0101010101010101010101010101010101010101010101010101010101010101"
  Input {
    output_reference: OutputReference { ..t_ref, output_index: 1 },
    output: Output {
      address: t_staked_script(),
      value: assets.from_lovelace(lovelace) |> assets.add(t_hash, other, 1),
      datum: InlineDatum(d),
      reference_script: None,
    },
  }
}

test withdraw_to_someone_else_fails() fail {
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay(t_m1, 10_000_000),
      agreement_output(t_datum(rest(), Active), 20_000_000),
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test withdraw_untagged_payout_fails() fail {
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay_untagged(t_executor, 10_000_000),
      agreement_output(t_datum(rest(), Active), 20_000_000),
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test withdraw_payout_tagged_for_another_agreement_fails() fail {
  let other: Data = #"0101010101010101010101010101010101010101010101010101010101010101"
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      Output { ..pay(t_executor, 10_000_000), datum: InlineDatum(other) },
      agreement_output(t_datum(rest(), Active), 20_000_000),
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test withdraw_with_open_validity_start_fails() fail {
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    Transaction { ..tx, validity_range: interval.everything },
  )
}

test withdraw_continuation_without_token_fails() fail {
  let cont = Output {
    ..agreement_output(t_datum(rest(), Active), 20_000_000),
    value: assets.from_lovelace(20_000_000),
  }
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [pay(t_executor, 10_000_000), cont],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test withdraw_with_two_outputs_at_the_script_fails() fail {
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay(t_executor, 10_000_000),
      agreement_output(t_datum(rest(), Active), 20_000_000),
      agreement_output(t_datum(rest(), Active), 2_000_000),
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

// Two agreements of this script in one transaction, one at a stake variant of
// the address: refused, so one payout can never satisfy both.
test double_satisfaction_across_stake_addresses_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_m1, t_m2],
    0,
    True,
  )
  run(
    d,
    Refund,
    Transaction { ..tx, inputs: [second_agreement(d, 30_000_000), ..tx.inputs] },
  )
}

test resume_by_one_member_fails() fail {
  run(
    t_datum(two_milestones(), Paused),
    Resume,
    status_tx(Paused, Active, [t_m2]),
  )
}

test pause_changing_another_field_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = spend_tx(
    d,
    30_000_000,
    [
      agreement_output(
        HitosDatum { ..d, status: Paused, executor: t_m1 },
        30_000_000,
      ),
    ],
    [t_m1, t_m2],
    0,
    False,
  )
  run(d, Pause, tx)
}

test refund_by_one_member_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, 30_000_000, [pay(t_funder, 30_000_000)], [t_m1], 0, True),
  )
}

test refund_underpaid_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, 30_000_000, [pay(t_funder, 29_999_999)], [t_m1, t_m2], 0, True),
  )
}

// The agreement holds more than its milestones (e.g. a top-up): all of it goes
// back to the funder, not only the milestones.
test refund_keeping_the_extra_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(
      d,
      32_000_000,
      [pay(t_funder, 30_000_000), pay_untagged(t_m1, 2_000_000)],
      [t_m1, t_m2],
      0,
      True,
    ),
  )
}

test refund_whole_value_with_extra() {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, 32_000_000, [pay(t_funder, 32_000_000)], [t_m1, t_m2], 0, True),
  )
}

test refund_untagged_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(
      d,
      30_000_000,
      [pay_untagged(t_funder, 30_000_000)],
      [t_m1, t_m2],
      0,
      True,
    ),
  )
}

test refund_without_burn_fails() fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, 30_000_000, [pay(t_funder, 30_000_000)], [t_m1, t_m2], 0, False),
  )
}

test expire_without_funder_signature_fails() fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Expire,
    spend_tx(d, 30_000_000, [pay(t_funder, 30_000_000)], [t_m1], 10_001, True),
  )
}

test expire_without_burn_fails() fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Expire,
    spend_tx(
      d,
      30_000_000,
      [pay(t_funder, 30_000_000)],
      [t_funder],
      10_001,
      False,
    ),
  )
}

// Expire ------------------------------------------------------------------------

test expire_after_deadline() {
  let d = t_datum(two_milestones(), Active)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_funder],
    10_001,
    True,
  )
  run(d, Expire, tx)
}

test expire_while_protocol_paused() {
  let d = t_datum(two_milestones(), Active)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_funder],
    10_001,
    True,
  )
    |> helpers.with_settings(True)
  run(d, Expire, tx)
}

test expire_at_deadline_fails() fail {
  let d = t_datum(two_milestones(), Active)
  let tx = spend_tx(
    d,
    30_000_000,
    [pay(t_funder, 30_000_000)],
    [t_funder],
    10_000,
    True,
  )
  run(d, Expire, tx)
}

// Open (mint) -------------------------------------------------------------------

fn open_tx(datum: HitosDatum, lovelace: Int, to: Address) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [helpers.mock_input(t_seed)],
    outputs: [Output { ..agreement_output(datum, lovelace), address: to }],
    mint: assets.from_asset(t_hash, t_token(), 1),
  }
}

fn run_open(tx: Transaction) -> Bool {
  hitos.mint(
    helpers.test_settings_policy,
    helpers.test_settings_token_name,
    Open { seed: t_seed },
    t_hash,
    tx,
  )
}

test open_agreement() {
  run_open(open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script()))
}

test open_underfunded_fails() fail {
  run_open(open_tx(t_datum(two_milestones(), Active), 29_999_999, t_script()))
}

test open_token_elsewhere_fails() fail {
  run_open(
    open_tx(
      t_datum(two_milestones(), Active),
      30_000_000,
      address.from_verification_key(t_funder),
    ),
  )
}

test open_in_approval_mode() {
  run_open(open_tx(t_adatum(two_milestones(), False), 30_000_000, t_script()))
}

test open_preapproved_fails() fail {
  run_open(open_tx(t_adatum(two_milestones(), True), 30_000_000, t_script()))
}

test open_unordered_milestones_fails() fail {
  let bad = list.reverse(two_milestones())
  run_open(open_tx(t_datum(bad, Active), 30_000_000, t_script()))
}

test open_unreachable_threshold_fails() fail {
  let d = HitosDatum { ..t_datum(two_milestones(), Active), threshold: 4 }
  run_open(open_tx(d, 30_000_000, t_script()))
}

test open_without_seed_fails() fail {
  let tx = Transaction {
    ..open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script()),
    inputs: [],
  }
  run_open(tx)
}

test open_at_a_stake_address_fails() fail {
  run_open(
    open_tx(t_datum(two_milestones(), Active), 30_000_000, t_staked_script()),
  )
}

test open_with_the_wrong_token_name_fails() fail {
  let tx = open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script())
  let wrong: AssetName = #"0101010101010101010101010101010101010101010101010101010101010101"
  run_open(
    Transaction {
      ..tx,
      outputs: [
        Output {
          ..agreement_output(t_datum(two_milestones(), Active), 30_000_000),
          value: assets.from_lovelace(30_000_000)
            |> assets.add(t_hash, wrong, 1),
        },
      ],
      mint: assets.from_asset(t_hash, wrong, 1),
    },
  )
}

test open_minting_two_tokens_fails() fail {
  let tx = open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script())
  run_open(Transaction { ..tx, mint: assets.from_asset(t_hash, t_token(), 2) })
}

test open_with_a_short_member_key_fails() fail {
  let d = HitosDatum {
    ..t_datum(two_milestones(), Active),
    members: [t_m1, t_m2, #"a3"],
  }
  run_open(open_tx(d, 30_000_000, t_script()))
}

test close_minting_fails() fail {
  hitos.mint(
    helpers.test_settings_policy,
    helpers.test_settings_token_name,
    Close,
    t_hash,
    Transaction {
      ..transaction.placeholder,
      mint: assets.from_asset(t_hash, t_token(), 1),
    },
  )
}

// Properties -------------------------------------------------------------------
//
// Each property runs on 100 random cases. A `fail` property must be rejected
// for every case generated, not only for one hand-picked example.

/// A schedule of 1 to 5 milestones with random amounts and strictly ascending
/// dates, all before the test agreement's expiry.
fn any_schedule() -> Fuzzer<List<Milestone>> {
  fuzz.list_between(
    fuzz.tuple(
      fuzz.int_between(1, 1_000_000_000_000),
      fuzz.int_between(1, 1_000),
    ),
    1,
    5,
  )
    |> fuzz.map(
        fn(steps) {
          list.foldl(
            steps,
            [],
            fn((amount, gap), acc: List<Milestone>) {
              let at = when acc is {
                [] -> gap
                [last, ..] -> last.unlock_at + gap
              }
              [Milestone { amount, unlock_at: at }, ..acc]
            },
          )
            |> list.reverse
        },
      )
}

test prop_open_any_valid_schedule(ms via any_schedule()) {
  run_open(open_tx(t_datum(ms, Active), total(ms), t_script()))
}

test prop_open_underfunded_fails(ms via any_schedule()) fail {
  run_open(open_tx(t_datum(ms, Active), total(ms) - 1, t_script()))
}

test prop_withdraw_never_pays_more_than_due(
  extra via fuzz.int_between(1, 19_999_999),
) fail {
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay(t_executor, 10_000_000 + extra),
      agreement_output(t_datum(rest(), Active), 20_000_000 - extra),
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test prop_withdraw_before_unlock_fails(
  start via fuzz.int_between(-1_000_000_000, 999),
) fail {
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Active), 20_000_000, start),
  )
}

test prop_withdraw_on_or_after_unlock(start via fuzz.int_between(1_000, 1_999)) {
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Active), 20_000_000, start),
  )
}

/// Any set of signers with at most one committee member, plus any of the
/// funder and the executor.
fn below_threshold() -> Fuzzer<List<VerificationKeyHash>> {
  fuzz.both(
    fuzz.sublist([t_m1, t_m2, t_m3]),
    fuzz.sublist([t_funder, t_executor]),
  )
    |> fuzz.such_that(fn((ms, _)) { list.length(ms) <= 1 })
    |> fuzz.map(fn((ms, others)) { list.concat(ms, others) })
}

test prop_pause_below_threshold_fails(signers via below_threshold()) fail {
  run(
    t_datum(two_milestones(), Active),
    Pause,
    status_tx(Active, Paused, signers),
  )
}

test prop_refund_below_threshold_fails(signers via below_threshold()) fail {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, 30_000_000, [pay(t_funder, 30_000_000)], signers, 0, True),
  )
}

/// What an agreement holds (at least its milestones) and a shortfall below it.
fn held_and_short() -> Fuzzer<(Int, Int)> {
  fuzz.int_between(30_000_000, 1_000_000_000_000)
    |> fuzz.and_then(
        fn(held) { fuzz.both(fuzz.constant(held), fuzz.int_between(1, held)) },
      )
}

test prop_refund_short_of_the_whole_value_fails(hs via held_and_short()) fail {
  let (held, short) = hs
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, held, [pay(t_funder, held - short)], [t_m1, t_m3], 0, True),
  )
}

test prop_refund_of_the_whole_value(
  held via fuzz.int_between(30_000_000, 1_000_000_000_000),
) {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Refund,
    spend_tx(d, held, [pay(t_funder, held)], [t_m2, t_m3], 0, True),
  )
}

// v4: only ADA and the thread token, and withdrawals close at expiry ---------

const t_other_policy =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

test open_with_another_token_fails() fail {
  let tx = open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script())
  expect [out] = tx.outputs
  run_open(
    Transaction {
      ..tx,
      outputs: [
        Output {
          ..out,
          value: assets.add(out.value, t_other_policy, "junk", 1),
        },
      ],
    },
  )
}

test withdraw_continuation_with_another_token_fails() fail {
  let cont = agreement_output(t_datum(rest(), Active), 20_000_000)
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay(t_executor, 10_000_000),
      Output {
        ..cont,
        value: assets.add(cont.value, t_other_policy, "junk", 1),
      },
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

test withdraw_without_an_end_fails() fail {
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    Transaction { ..tx, validity_range: interval.after(1_000) },
  )
}

test withdraw_after_expiry_fails() fail {
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 10_001),
  )
}

test prop_withdraw_valid_past_expiry_fails(
  end via fuzz.int_between(10_001, 1_000_000_000),
) fail {
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    Transaction { ..tx, validity_range: interval.between(1_000, end) },
  )
}

test withdraw_ending_exactly_at_expiry() {
  let tx = first_withdraw_tx(t_datum(rest(), Active), 20_000_000, 1_000)
  run(
    t_datum(two_milestones(), Active),
    Withdraw,
    Transaction { ..tx, validity_range: interval.between(1_000, 10_000) },
  )
}

// v5: exact amounts, no reference scripts, whole lifecycles ------------------

test open_with_a_reference_script_fails() fail {
  let tx = open_tx(t_datum(two_milestones(), Active), 30_000_000, t_script())
  expect [out] = tx.outputs
  run_open(
    Transaction {
      ..tx,
      outputs: [Output { ..out, reference_script: Some(t_other_policy) }],
    },
  )
}

test continuation_with_a_reference_script_fails() fail {
  let cont = agreement_output(t_datum(rest(), Active), 20_000_000)
  let tx = spend_tx(
    t_datum(two_milestones(), Active),
    30_000_000,
    [
      pay(t_executor, 10_000_000),
      Output { ..cont, reference_script: Some(t_other_policy) },
    ],
    [t_executor],
    1_000,
    False,
  )
  run(t_datum(two_milestones(), Active), Withdraw, tx)
}

// Expiry is the funder's last word: a pause does not hold it back.
test expire_while_agreement_paused() {
  let d = t_datum(two_milestones(), Paused)
  run(
    d,
    Expire,
    spend_tx(
      d,
      30_000_000,
      [pay(t_funder, 30_000_000)],
      [t_funder],
      10_001,
      True,
    ),
  )
}

/// Withdraw every milestone of `remaining` in order, each in its own
/// transaction, pausing and resuming before each one when `disputed`. True
/// when every step passes and the agreement holds exactly `held` throughout.
fn withdraw_all(remaining: List<Milestone>, held: Int, disputed: Bool) -> Bool {
  when remaining is {
    [] -> held == 0
    [m, ..later] -> {
      let d = t_datum(remaining, Active)
      let paused = t_datum(remaining, Paused)
      let dispute = or {
        !disputed,
        and {
          run(
            d,
            Pause,
            spend_tx(
              d,
              held,
              [agreement_output(paused, held)],
              [t_m1, t_m2],
              m.unlock_at,
              False,
            ),
          ),
          run(
            paused,
            Resume,
            spend_tx(
              paused,
              held,
              [agreement_output(d, held)],
              [t_m2, t_m3],
              m.unlock_at,
              False,
            ),
          ),
        },
      }
      let left = held - m.amount
      let outputs = when later is {
        [] -> [pay(t_executor, m.amount)]
        _ ->
          [
            pay(t_executor, m.amount),
            agreement_output(t_datum(later, Active), left),
          ]
      }
      let withdrawn = run(
        d,
        Withdraw,
        spend_tx(d, held, outputs, [t_executor], m.unlock_at, later == []),
      )
      dispute && withdrawn && withdraw_all(later, left, disputed)
    }
  }
}

// A whole lifecycle: any schedule opens with exactly its sum, every milestone
// is withdrawn in order (with a pause and a resume before each one, or
// without), each step leaves exactly what is still owed, and nothing is left
// at the end.
test prop_whole_lifecycle_conserves_value(
  case via fuzz.both(any_schedule(), fuzz.bool()),
) {
  let (ms, disputed) = case
  and {
    run_open(open_tx(t_datum(ms, Active), total(ms), t_script())),
    withdraw_all(ms, total(ms), disputed),
  }
}

// The agreement holds exactly what is owed: one lovelace more or less at
// opening, or in a continuation, is refused.
test prop_open_with_any_other_amount_fails(
  case via fuzz.both(any_schedule(), off_by()),
) fail {
  let (ms, delta) = case
  run_open(open_tx(t_datum(ms, Active), total(ms) + delta, t_script()))
}

test prop_withdraw_leaving_any_other_amount_fails(delta via off_by()) fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Withdraw,
    spend_tx(
      d,
      30_000_000,
      [
        pay(t_executor, 10_000_000),
        agreement_output(t_datum(rest(), Active), 20_000_000 + delta),
      ],
      [t_executor],
      1_000,
      False,
    ),
  )
}

test prop_pause_leaving_any_other_amount_fails(delta via off_by()) fail {
  let d = t_datum(two_milestones(), Active)
  run(
    d,
    Pause,
    spend_tx(
      d,
      30_000_000,
      [agreement_output(t_datum(two_milestones(), Paused), 30_000_000 + delta)],
      [t_m1, t_m2],
      1_000,
      False,
    ),
  )
}

/// A non-zero difference, in either direction.
fn off_by() -> Fuzzer<Int> {
  fuzz.either(fuzz.int_between(1, 5_000_000), fuzz.int_between(-5_000_000, -1))
}

// Shared test vector with off-chain/src/hitos.test.ts: both sides must derive
// the same thread-token name from the same seed.
test thread_token_name_vector() {
  thread_token_name(t_seed) == #"2a43923f8b3f6029267ab794cbecbc510b6f862c80ce3bbb7f81085fbca0ad7f"
}
