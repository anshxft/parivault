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
