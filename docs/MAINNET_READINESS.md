# Mainnet readiness

**Not ready.** This is a testnet project with play money. Here is what stands between it and real money.

| Area | Now | Before real money |
|---|---|---|
| Audit | Our own review, tests, mutations, Slither and a proof of the arithmetic | An outside audit by people who know FHEVM |
| Council | Two of three wallets, all held by one person on testnet | Three independent people or institutions |
| Assets | Time locks. Nothing is invested | Real slow assets, with a value the solvency test can trust |
| Interest | Play money put in beforehand | A source that pays without revealing the amount. [Our reserve rule would be too expensive](#the-interest-reserve) |
| Small groups | Totals open at three wallets. One person can use several | A much higher minimum, and perhaps verified holders |
| What the council can read | The cash left after a close, which [gives away more than we intended](#what-the-council-can-read) | A yes or no instead of the number |
| Round length | 5 minutes, so that a visitor can see one | Days, set from how fast the assets can be sold |
| Keeper | Can be hosted for free, with no guarantee of timing. Two can run side by side, and both have a health check | Two run by different people, with an alert connected |
| Zama | We trust its coprocessor, key network and relayer | The same, with a plan for the day it stops |
| When something breaks | A [runbook](RUNBOOK.md), partly rehearsed | People on call, and the rest rehearsed |
| Law | Not looked at | A fund with investors is regulated almost everywhere |

## The steps, in order

None of these has started. Each one ends with something that others can check, and the next one waits for it.

| Step | What happens | Done when |
|---|---|---|
| 1. A new version | The council gets [a yes or no instead of the cash left](#what-the-council-can-read), [interest comes from the assets](#the-interest-reserve), more wallets are needed to open a total, and there is [a decision about a pause](#no-emergency-button) | The attacks we know are tests that pass, the proofs run again, and closing a round still fits in one transaction |
| 2. Testing it in public | Several people who do not know each other play the same rounds on testnet for some weeks | A run in the evidence with wallets that are not ours |
| 3. An outside audit | See [below](#the-audit) | The report is public, and every finding is fixed or explained |
| 4. An independent council | See [below](#the-council) | Three named members have practised a lock and a lost key together, on testnet |
| 5. One small real asset | See [below](#from-time-locks-to-real-assets) | It has been bought, valued and paid back once, with an amount we could afford to lose |
| 6. Opening | A low public limit on deposits, raised only after quiet months | There is no date for this, and we do not promise one |

### The audit

- **What:** `Parivault.sol`, `Council.sol` and `EncryptedRatio.sol`, 763 lines with comments today, and how they use Zama's library and the cUSDC token.
- **Who:** a team that has reviewed FHEVM contracts before. An ordinary Solidity audit can miss the kind of mistake that hurt us most: a
  number that is encrypted, and still tells something by when it changes or whom it is shown to.
- **What they get from us:** the [threat model](THREAT_MODEL.md) with the leaks we found, the [40 safeguards](SAFEGUARDS.md) with the test for
  each, the [proofs](TESTING.md#the-arithmetic-is-proved) with a list of what they take for granted, and the known limits.
- **What we would ask first:** who can learn what from two readings of the same number, whether the hand-written formulas match the code, and
  what happens to a round when Zama answers late.
- **After it:** a public reward for whoever finds more, before real money comes in. There is none today.

### The council

- Three members who do not work for each other: for example the fund's administrator, a custodian, and somebody chosen by the investors.
- Each has a hardware wallet of their own, and no one person can reach two of them.
- The names, the addresses and the rule for replacing a member are public. Replacing one is not possible in this version. With one key lost two
  members are left. With two lost, no new money can be locked. Withdrawals do not need the council.
- They practise on testnet first: a lock, a refused lock, a member who does not answer, and a lost key.

### From time locks to real assets

A time lock always gives back what went in, on time. A loan may do neither. The way there has three stages:

1. **Something short and dull,** such as tokenized treasury bills that can be sold within days. The fund learns to buy, value and sell, with little that can go wrong.
2. **A value from outside.** The answer to "does the fund hold what it owes" needs a price that somebody independent reports, with a rule for a price
   that is old or missing. Then the fund must be able to write a loss down for everybody equally. The current contract cannot do that.
3. **Loans.** The length of a round is then set from how fast the assets really pay back, and the reserve from the worst round we expect.

The size of each purchase will probably be visible, because most asset contracts are public. The amounts of the investors would stay encrypted.

## What the public rehearsal leaves open

A normal round, a shortage and a recovery have run on the [public testnet](../evidence/testnet-run.json), played by one person who
opened the amounts of their own three test wallets. That leaves
asset valuation, operator independence and service failures open. A solvent round can still be short of liquid cash.

## The interest reserve

**This part of the design does not carry over to real money.** Before it pays interest, the fund checks that enough was put in for the
most that everyone together could have deposited. It counts every move so far, blank ones too, as a full deposit of 137,438 USDC.

An example: after 1,000 moves, a year of interest at 5% needs about 6.9 million USDC put in beforehand. If those moves really
brought in 1 million, the interest itself is only 50,000. The rest sits idle, and `fundYield` has no way back out.

We chose it for testnet because it is simple and leaks nothing. The check uses public numbers only, so whether interest is paid tells
nobody how much is in the fund, and play money can sit idle for free. Real money needs a source whose payments do not reveal the
amount, or a tighter bound that gives away nothing new.

**A design that would do, not built.** Give the fund a public size limit and count that instead of the moves. The most that can earn
interest is then the limit, however many moves there are. With a limit of 2 million USDC a year at 5% needs 100,000 put in beforehand,
or 200,000 if exit costs get as much room again as today, instead of 6.9 million. It still depends on public numbers only.

It has a price. Each move reserves room for the largest deposit until the round closes, so that nobody can probe the total. With today's
largest deposit of 137,438 USDC only 14 moves would fit in a round. At 10,000 USDC it would be 200, so large holders would need
several moves. This changes the contract, and so needs a new version, the same tests and proofs again, and an audit.

**What we would choose for real money, not built.** Promise no rate, and pay only what the assets brought in. When an asset comes back with more
than was paid for it, the extra goes into the same pot as the exit costs, and holders are credited from there at the next closes, in proportion to
their positions. The contract does this for exit costs already. Nothing has to be put in beforehand, so no money sits idle.

It gives something away. Holders see their own position grow, and so learn what the fund earned for each dollar in it. If the yield of the
asset is known, they can estimate how much of the fund is invested, though nobody's own amount. Ordinary funds publish that figure, so we think it is
acceptable, and it should be said openly. It needs the same care with losses as [above](#from-time-locks-to-real-assets).

## What the council can read

With three tiny deposits a council member can open the cash left after any close, and two readings can give away one person's amount.
The [threat model](THREAT_MODEL.md#known-limits) has the attack and its tests.

**A design that would do, not built.** The council needs that number for one question: can we lock this much and still pay people? The
contract can answer it itself. A member hands in an encrypted amount, and the fund compares it with what is free above the reserve. The
number itself is opened to nobody. The answer is still a hint, and somebody who may ask often can narrow the cash down, so it should be
given once for each round and only when two members agree on the question. It needs a new version, the same tests and proofs, and an audit.

## If Zama's service stops

Amounts cannot be read or moved until it returns. Nothing is lost on the chain, but nobody can leave. There is no way out in this
version, and a real fund would need one.

The fund cannot solve this alone. Balances exist only as Zama's ciphertexts, in the fund and in cUSDC itself, so without the service even
a payout in cUSDC cannot be worked out. We see two honest options. One is a contract with the operators about how long an outage may
last and who takes over the keys. The other is an exit in public USDC against amounts that holders had decrypted beforehand, which
tells everybody those amounts. Neither is built.

## No emergency button

Nobody can pause the fund, change its rules or move its money. That protects people from the council, and it also means that a bug
cannot be stopped. For real money that needs an open debate, not a quiet default. One possible middle way is a pause that only stops
new deposits and locks, never withdrawals.

Such a pause could need two of three council members, end by itself after a fixed number of rounds, and leave `settle`, `seal`,
`returnTranche` and withdrawals untouched. Then the worst it can do is keep new money out. It would be a new version too.
