# Design

How the fund works inside, and why it is built this way. The code is `Parivault.sol`,
`Council.sol` and `EncryptedRatio.sol` in `contracts/src`.
What it does not protect against is in the [threat model](THREAT_MODEL.md).

## Why it needs encryption

A run feeds on two facts: people can see others leaving, and whoever leaves first is paid first. A fund could fix the second
one on a public chain by paying everyone in a round the same share. The first would remain. Each request would still be
visible as it arrives, and a large one would still start the run.

Hiding the requests is not enough either, because the contract must add them up and divide by the total to pay anyone. With
Zama's FHEVM it does that arithmetic on encrypted numbers, so no server and no manager ever holds the plain ones.

## The parts

```mermaid
flowchart LR
  subgraph browser["Your browser"]
    site["Website"]
    kit["Zama SDK<br/>encrypts and decrypts"]
  end
  subgraph chain["BNB testnet"]
    fund["Parivault<br/>encrypted totals and positions"]
    council["Council<br/>2 of 3 members"]
    usdc["Private USDC<br/>ERC-7984"]
  end
  subgraph zama["Zama"]
    fhe["Coprocessor<br/>computes on ciphertexts"]
    kms["Key network<br/>decrypts only what is allowed"]
  end
  keeper["Keeper<br/>no special rights"]

  site --> kit
  kit -- "encrypted moves" --> fund
  council -- "locks for a fixed time" --> fund
  keeper -- "closes, returns, publishes" --> fund
  fund <--> usdc
  fund -- "operations" --> fhe
  kms -- "your own amounts" --> kit
```

The council, the keeper and the website never hold a plain amount that belongs to somebody else. Each of them can stop, and
people can still close rounds and collect.

## One round

| Step | Call | Who | What happens |
|---|---|---|---|
| Move | `move` | Anyone | Takes an encrypted deposit and an encrypted withdrawal. Either or both can be zero |
| Close | `seal` | Anyone, after the timer | Fixes one share for every request, and tests whether the fund holds what it owes |
| Collect | `settle` | Anyone, for anyone | Pays a request at that share. The unpaid part returns to the holder's position |
| Publish | `disclose` | Anyone, after the delay | Opens the round's totals, if enough wallets moved. The manager has no way to stop it |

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
  collect --> publish["Totals opened after the delay,<br/>zero if fewer than 3 withdrew"]
  ratio --> next["Next round opens"]
```

The two questions about cash are drawn here for the reader. The contract never learns the answer: it does both and keeps the
right one, encrypted.

The manager has one power, `lockTranche`, which moves cash into a time lock inside the same contract. When the time is up
anyone can call `returnTranche`. The manager is a contract, `Council`, and it takes two of its three members.

## Decisions

**One entry point.** Deposits, withdrawals and blank moves all go through `move`, write the same storage and make the same
token call. If they were separate functions, the function name alone would give the direction away.

**Division on encrypted numbers.** The share is `min(1, cash / requested)`, and FHEVM can only divide by a plain number.
`EncryptedRatio` does long division one bit at a time: double the remainder, compare, subtract if it fits. Twelve bits give the
share in steps of 1/4096.

**Closing costs the same for any number of people.** `seal` works on running totals and never loops over holders. Each payout
is worked out later, in its own `settle`.

**Leaving a short round costs a little.** The contract keeps part of each payout. While at least a third of the requests can be
paid it is `(1 − share) / 32`. Below a third it is `(2 − 4 × share) / 32`, four times as steep:

| Share that can be paid | 100% | 75% | 50% | 33% | 25% | 10% | 1% |
|---|---|---|---|---|---|---|---|
| Kept from a payout | 0% | 0.8% | 1.6% | 2.1% | 3.1% | 4.9% | 4.9% |

The formula tends to 6.25%, but amounts are rounded down in steps of 1/4096, so the most anyone can lose this way is 6.06%.
It goes to the people who stay, through an index, so nobody has to be paid one by one. The steep part also falls on people who
need their money that day. Measured against what was asked for, the cost is never more than about 0.8%, because little is paid when
the rate is high. The demo page draws the curve.

**Interest is the same for everyone and says nothing.** While money is locked, every position earns one public yearly rate. The
obvious design pays interest on the locked amount, but holders could then divide their own interest by their own position and
read how much is locked, which after a quiet round can be one person's deposit. So:

- The rate is fixed when the fund is deployed, and interest runs by the clock. More locks at once do not add more.
- It is added before each move, so money that arrives late earns nothing for the time before it.
- It comes from money put in with `fundYield`. Anyone can add to it and nobody can take it out.
- Whether there is enough is decided from public numbers only: the count of moves so far, times the largest possible deposit.
  Comparing with the real total would leak it. The price is a large idle reserve. With play money that costs nothing. With real
  money it would be expensive, and this part would need another design.
- The solvency test counts that reserve as spoken for, so it cannot hide a gap in what holders are owed.

The interest is simulated. Nothing is invested, and a lock of nothing would earn just as much.

**Three people behind one address.** `Council` is the fund's manager. One member suggests an encrypted amount, all three can
decrypt it, and a second one agrees, which locks it in the same transaction. A plain multisig would not do: it would ask people to
approve a number they cannot read. Members are fixed. Losing one key leaves two, which still works. Losing two stops new locks,
and nothing else: old locks return, rounds close and people are paid.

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
| `move` | 8.60M | 2.97M |
| `seal` | 18.09M | 4.71M |
| `settle` | 4.70M | 2.21M |

Interest is included, and it is worked out beside the longest chain, not on it. The costs were measured on Zama's local test stack, and the limits were read from BNB testnet. `seal` is close to the limit in
sequence, so a test fails if it ever passes 4.75M. There is
almost no room left there for new features.

## From testnet to real money

In the order we would do it:

1. An outside audit. So far there is only our own review.
2. Three independent people on the council. The code allows it, but on testnet one person holds all three keys.
3. A keeper that is always on, with an alert wired to its health check.
4. Real slow assets, such as tokenised treasury bills, in place of the time locks and the simulated interest. The solvency
   test then also needs a trustworthy value for them, and interest needs a source that does not reveal the amount.
5. Longer rounds and a larger minimum crowd, chosen with real holder numbers.
