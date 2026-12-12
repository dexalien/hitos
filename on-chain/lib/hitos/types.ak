use aiken/crypto.{VerificationKeyHash}
use cardano/transaction.{OutputReference}

/// One tranche of the agreement: `amount` lovelace that the executor can
/// withdraw once the transaction's validity range starts at or after
/// `unlock_at` (POSIX time in milliseconds).
pub type Milestone {
  amount: Int,
  unlock_at: Int,
}

pub type Status {
  Active
  Paused
}

/// State of one agreement, held inline at the script address next to its
/// thread token. `milestones` are the ones not yet withdrawn, in unlock order.
pub type HitosDatum {
  funder: VerificationKeyHash,
  executor: VerificationKeyHash,
  members: List<VerificationKeyHash>,
  threshold: Int,
  milestones: List<Milestone>,
  expire_at: Int,
  status: Status,
  /// Approval mode, fixed at open: when true, each milestone must be approved
  /// (by the committee or the funder) before the executor can withdraw it.
  require_approval: Bool,
  /// Whether the next milestone has been approved. Reset after each withdrawal.
  next_approved: Bool,
}

/// Spend redeemer.
pub type Action {
  Withdraw
  Approve
  Pause
  Resume
  Refund
  Expire
}

/// Mint redeemer. `Open` mints the thread token of a new agreement, named after
/// the hash of `seed`, a UTxO the transaction must spend. `Close` only burns.
pub type MintAction {
  Open { seed: OutputReference }
  Close
}
