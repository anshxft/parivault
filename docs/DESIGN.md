# Design

How the fund works inside, and why it is built this way. The code is `Parivault.sol`,
`Council.sol` and `EncryptedRatio.sol` in `contracts/src`.
What it does not protect against is in the [threat model](THREAT_MODEL.md).

## Why it needs encryption

A run feeds on two facts: people can see others leaving, and whoever leaves first is paid first. A fund could fix the second
one on a public chain by paying everyone in a round the same share. The first would remain. Each request would still be
visible as it arrives, and a large one could encourage others to leave.

Hiding the requests is not enough either, because the contract must add them up and divide by the total to pay anyone. With
Zama's FHEVM it does that arithmetic on encrypted numbers, so no server and no manager ever holds the plain ones.

The parts and how they talk to each other are drawn in [Architecture](ARCHITECTURE.md).

## One round

| Step | Call | Who | What happens |
|---|---|---|---|
| Move | `move` | Anyone | Takes an encrypted deposit and an encrypted withdrawal. Either or both can be zero |
| Close | `seal` | Anyone, once the time is up. From then on nobody can join | Fixes one share for every request, and tests whether the fund holds what it owes |
| Collect | `settle` | Anyone, for anyone | Pays a request at that share. The unpaid part returns to the holder's position |
| Publish | `disclose` | Anyone, after the delay | Opens the round's totals, if enough wallets moved. The council has no way to stop it |

```mermaid
flowchart TD
  open["Round open<br/>encrypted moves arrive"] --> timer{"Timer over?"}
  timer -- "no" --> open
  timer -- "yes, anyone calls seal" --> check["Test: holds what it owes?<br/>public yes or no"]
  check --> interest["Add interest and<br/>earlier exit costs"]
  interest --> ratio["Work out one encrypted share"]
  ratio --> enough{"Cash for everyone?"}
  enough -- "yes" --> full["Everyone paid in full"]
  enough -- "no" --> part["Same share for everyone,<br/>less the exit cost"]
  part --> stay["Exit cost goes to<br/>people who stay"]
  full --> collect["Collect, any time later"]
  part --> collect
  closeTotals["Eligible totals after the delay"]
  check --> closeTotals
  ratio --> next["Next round opens"]
```

The two questions about cash are drawn here for the reader. The contract never learns the answer: it does both and keeps the
right one, encrypted.

The council has one power over the money, `announceTranche`. It names an amount of cash for a time lock inside the same contract.
Two rounds later, and only for a while, anyone can call `startTranche`, and when the time is up anyone can call `returnTranche`. The
code calls it the fund's `manager`. That is a contract, `Council`, and it takes two of its three members.

## Decisions

**One entry point.** Deposits, withdrawals and blank moves all go through `move`, write the same storage and make the same
token call. If they were separate functions, the function name alone would give the direction away.

**Division on encrypted numbers.** The share is `min(1, cash / requested)`, and FHEVM can only divide by a plain number.
`EncryptedRatio` does long division: double the remainder, compare, subtract if it fits. Twelve bits give the share in steps of
1/4096. Four of the bits are found in pairs, which costs more work and makes the chain of waiting steps shorter.

**Closing costs the same for any number of people.** `seal` works on running totals and never loops over holders. Each payout
is worked out later, in its own `settle`.

**Leaving a short round costs a little.** Seeing a shortage with a tiny withdrawal cannot be prevented, so acting on it has a price. The
rate and the reasons are in the [economic model](ECONOMIC_MODEL.md).

**Locks are announced two rounds ahead.** In version 2 the council could lock cash in the middle of a round and lower the share of people
who had already asked. Now everyone who asks up to the end of the round after the announcement is paid from cash the lock cannot
reach. One round would not be enough, because an announcement in its last second would leave no time to react. In the round where it starts, the share can still be lower, which everyone could see coming. The reserve is worked out when a lock
starts and not at the close, because the close has no room left for it.

**Nobody joins after the time is up.** See [Safeguards](SAFEGUARDS.md).

**Nothing can be changed afterwards.** No upgrade, no pause and no setting. A policy that can change needs people to watch it.

**Interest is the same for everyone and says nothing.** While money is locked, every position earns one public yearly rate. The
obvious design pays interest on the locked amount, but holders could then divide their own interest by their own position and
read how much is locked, which after a quiet round can be one person's deposit. So:

- The rate is fixed when the fund is deployed, and interest runs by the clock. More locks at once do not add more.
- It is added before each move, so money that arrives late earns nothing for the time before it.
- It comes from money put in with `fundYield`. Anyone can add to it and nobody can take it out.
- Whether there is enough is decided from public numbers only: the count of moves so far, times the largest possible deposit.
  Comparing with the real total would leak it.
- The solvency test counts that reserve as spoken for, so it cannot hide a gap in what holders are owed.

**The price is a large idle reserve.** With play money that costs nothing, which is why we chose the simple rule for testnet. With real
money it would be far too expensive, and this part would need another design. [Mainnet readiness](MAINNET_READINESS.md#the-interest-reserve)
has an example in numbers.

The interest is simulated. Nothing is invested, and a lock of nothing would earn just as much.

**Three people behind one address.** `Council` is the fund's manager. One member suggests an encrypted amount, all three can
decrypt it, and a second one agrees, which announces the lock in the same transaction. A plain multisig would not do: it would ask people to
approve a number they cannot read. Members are fixed. Losing one key leaves two, which still works. Losing two stops new locks,
and nothing else: old locks return, rounds close and people are paid.

**Totals need a real crowd.** A total over one person is that person's amount. The contract counts, in encrypted form, how many
wallets really withdrew or deposited. It masks the requested total and the net allocation below three withdrawers and closing liquidity below three depositors. See [Confidentiality](CONFIDENTIALITY.md).

**An answer may not depend on the open round.** A depositor learns whether their deposit was accepted. That test uses only the
public move count and the total from the last close. Our first version used the live total, and it leaked.

**The solvency test comes first in `seal`.** Closing only moves value between two totals whose sum is tested, so the answer is
the same before and after. Doing it first keeps it off the longest chain of encrypted operations.

## What it costs

`seal` is the heaviest call: 18.13M of the 20M units of encrypted work FHEVM allows, and 3.93M of the 5M in sequence. All numbers are in
[Benchmarks](BENCHMARKS.md), and the way to real money is in [Mainnet readiness](MAINNET_READINESS.md).
