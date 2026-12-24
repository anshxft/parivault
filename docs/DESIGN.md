# Design

How the fund works inside, and why it is built this way. The code is `contracts/src/Parivault.sol` and `EncryptedRatio.sol`.
What it does not protect against is in the [threat model](THREAT_MODEL.md).

## Why it needs encryption

A run feeds on two facts: people can see others leaving, and whoever leaves first is paid first. A fund could fix the second
one on a public chain by paying everyone in a round the same share. The first would remain. Each request would still be
visible as it arrives, and a large one would still start the run.

Hiding the requests is not enough either, because the contract must add them up and divide by the total to pay anyone. With
Zama's FHEVM it does that arithmetic on encrypted numbers, so no server and no manager ever holds the plain ones.

## One round

| Step | Call | Who | What happens |
|---|---|---|---|
| Move | `move` | Anyone | Takes an encrypted deposit and an encrypted withdrawal. Either or both can be zero |
| Close | `seal` | Anyone, after the timer | Fixes one share for every request, and tests whether the fund holds what it owes |
| Collect | `settle` | Anyone, for anyone | Pays a request at that share. The unpaid part returns to the holder's position |
| Publish | `disclose` | Anyone, after the delay | Opens the round's totals, if enough wallets moved. The manager has no way to stop it |

The manager has one power, `lockTranche`, which moves cash into a time lock inside the same contract. When the time is up
anyone can call `returnTranche`.

## Decisions

**One entry point.** Deposits, withdrawals and blank moves all go through `move`, write the same storage and make the same
token call. If they were separate functions, the function name alone would give the direction away.

**Division on encrypted numbers.** The share is `min(1, cash / requested)`, and FHEVM can only divide by a plain number.
`EncryptedRatio` does long division one bit at a time: double the remainder, compare, subtract if it fits. Twelve bits give the
share in steps of 1/4096.

**Closing costs the same for any number of people.** `seal` works on running totals and never loops over holders. Each payout
is worked out later, in its own `settle`.

**Leaving a short round costs a little.** The contract keeps `(1 − share) / 32` of each payout. That is nothing when there is cash
for everyone, and approaches 3.125% when there is almost none. It goes to the people who stay, through an index, so nobody has to
be paid one by one.

**Totals need a real crowd.** A total over one person is that person's amount. The contract counts, in encrypted form, how many
wallets really withdrew or deposited, and replaces the total with zero below three.

**An answer may not depend on the open round.** A depositor learns whether their deposit was accepted. That test uses only the
public move count and the total from the last close. Our first version used the live total, and it leaked.

**The solvency test comes first in `seal`.** Closing only moves value between two totals whose sum is tested, so the answer is
the same before and after. Doing it first keeps it off the longest chain of encrypted operations.

## What it costs

FHEVM limits the encrypted work in one transaction: 20 million units in total and 5 million in sequence.

| Call | Total | In sequence |
|---|---|---|
| `move` | 7.61M | 2.83M |
| `seal` | 16.67M | 4.62M |
| `settle` | 4.70M | 2.21M |

The costs were measured on Zama's local test stack, and the limits were read from BNB testnet. `seal` is close to the limit in
sequence, so a test fails if it ever passes 4.75M.

## From testnet to real money

In the order we would do it:

1. An outside audit. So far there is only our own review.
2. A hosted keeper with an alert when it stops, so that rounds close on time.
3. Several people behind the manager wallet instead of one.
4. Real slow assets, such as tokenised treasury bills, in place of the time locks. The solvency test then also needs a
   trustworthy value for them.
5. Longer rounds and a larger minimum crowd, chosen with real holder numbers.
