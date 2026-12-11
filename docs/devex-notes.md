# Developer-experience notes

What it took to go from zero Cardano experience to this project on preprod, written down as it happened, with a suggestion for each point. The team came from EVM development and from business, with no prior Cardano work.

## What worked well

- **cardano-init.** One command produced an on-chain, off-chain and devnet project that was already wired together and passing its tests. Our time went into our own validator instead of wiring the stack by hand.
- **ContractsLibrary.** The committee check (`smart_wallet/checks.members_signed`) and the protocol brake (`Settings` with `pause_protocol`) dropped in as they were. We wrote neither, and both are covered by the library's own tests.
- **The blueprint as the contract between layers.** The off-chain code reads the CIP-57 blueprint at build time, so on-chain changes reached the transaction builders with no hand-copied hashes.
- **Aiken tests.** Fast enough to run on every change, so every guardrail got its own named test.
- **Demeter.** A preprod Blockfrost endpoint on the free plan, ready in minutes.

## Where we got stuck

Minutes are time lost, not time spent; — where we did not log it.

| Step | What happened | Minutes | Suggestion |
|---|---|---|---|
| Install (Windows) | `npm i -g cardano-init` failed in its postinstall: Git Bash's `tar` read `C:` as a remote host. The PowerShell installer worked. | 3 | Point Windows users to the PowerShell installer first. |
| Install | `aikup install` put `aiken` in `~/.aiken/bin` without adding it to `PATH`. | 3 | Print the `PATH` line to add after installing. |
| Scaffold | The generated `.env` targets `preview`; the hackathon asks for `preprod`. | 1 | Ask for the network during scaffolding. |
| Scaffold (Windows) | The Justfile needs a POSIX shell, so `just` fails from PowerShell. | 2 | Say in the README that on Windows it runs from Git Bash or WSL. |
| Devnet (Windows) | Yaci DevKit has no native Windows support, so the end-to-end test needs WSL, which needs admin rights and a large download. | 50 | A Windows note near the top of the devnet README, with the WSL steps. |
| Devnet | The first `just test` downloads cardano-node (about 200 MB) and the 150 s readiness wait runs out; the second run passes. | 8 | A longer wait on the first run, or a separate download step. |
| Devnet | The template's end-to-end test takes about six minutes per run. | — | Mark it as slow, or offer a quick mode. |
| Devnet | After the laptop slept, the devnet clock fell about 20 minutes behind and transactions stopped confirming. | 15 | Document "restart the devnet after a suspend". |
| Devnet | Vitest runs test files in parallel and the faucet rejects concurrent top-ups. | 10 | Run end-to-end files in sequence, or retry top-ups in the template. |
| Off-chain | Mesh 2 builds a withdrawal dated in the future with only a warning; the node refuses it at submit. | 5 | A clearer error at build time for a validity range in the future. |
| Preprod | Right after a transaction, the public indexer sometimes listed the wallet with no UTxOs ("no UTxOs are given for the payer"). | — | A helper in the template that waits until the indexer has caught up. |
| Frontend | cardano-init has no frontend template, and the official Mesh Next.js template uses a different major Mesh version from the scaffold. | — | A frontend option in cardano-init that matches its off-chain versions. |
| Frontend | Koios does not accept browser requests (no CORS) and rejects an empty bearer token, so reading preprod with no key needs a small server route. | — | Document the keyless pattern for read-only dApps. |

## Coming from EVM

| EVM habit | What eUTxO needed instead |
|---|---|
| One contract holds a mapping of every agreement | One UTxO per agreement, identified by a thread token minted once, so fake UTxOs at the address are ignored |
| `block.timestamp` inside the contract | Dates checked against the transaction's validity range, built off-chain |
| The contract pays out | The transaction pays out; the validator checks every output and compares the whole continuation datum |
| `onlyOwner` modifiers | Required signers, checked with ContractsLibrary's `members_signed` |
| An "emergency pause" in each contract | One shared Settings UTxO read as a reference input |

## Summary

**Top three frictions:** the devnet on Windows, indexer lag right after a transaction, and the missing frontend path.

**Top three things that worked:** the cardano-init scaffold, the ContractsLibrary building blocks, and the blueprint as the single interface between on-chain and off-chain code.
