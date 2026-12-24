# Mainnet readiness

**Not ready.** This is a testnet project with play money. Here is what stands between it and real money.

| Area | Now | Before real money |
|---|---|---|
| Audit | Our own review, tests, mutations and Slither | An outside audit by people who know FHEVM |
| Council | Two of three wallets, all held by one person on testnet | Three independent people or institutions |
| Assets | Time locks. Nothing is invested | Real slow assets, with a value the solvency test can trust |
| Interest | Play money put in beforehand | A source that pays without revealing the amount. [Our reserve rule would be too expensive](#the-interest-reserve) |
| Small groups | Totals open at three wallets. One person can use several | A much higher minimum, and perhaps verified holders |
| Round length | 5 minutes, so that a visitor can see one | Days, set from how fast the assets can be sold |
| Keeper | Can be hosted for free, with no guarantee of timing | Two independent ones, with an alert on their health check |
| Zama | We trust its coprocessor, key network and relayer | The same, with a plan for the day it stops |
| Law | Not looked at | A fund with investors is regulated almost everywhere |

## What a public rehearsal could establish

A complete V3 rehearsal should link the deployment, shortage, settlement and recovery transactions to their blocks and
show how participants checked their own outcomes without publishing private balances. Even a successful rehearsal leaves
asset valuation, operator independence and service failures open. A solvent round can still be short of liquid cash.

## The interest reserve

**This part of the design does not carry over to real money.** Before it pays interest, the fund checks that enough was put in for the
most that everyone together could have deposited. It counts every move so far, blank ones too, as a full deposit of 137,438 USDC.

An example: after 1,000 moves, a year of interest at 5% needs about 6.9 million USDC put in beforehand. If those moves really
brought in 1 million, the interest itself is only 50,000. The rest sits idle, and `fundYield` has no way back out.

We chose it for testnet because it is simple and leaks nothing. The check uses public numbers only, so whether interest is paid tells
nobody how much is in the fund, and play money can sit idle for free. Real money needs a source whose payments do not reveal the
amount, or a tighter bound that gives away nothing new.

## If Zama's service stops

Amounts cannot be read or moved until it returns. Nothing is lost on the chain, but nobody can leave. There is no way out in this
version, and a real fund would need one.

## No emergency button

Nobody can pause the fund, change its rules or move its money. That protects people from the council, and it also means that a bug
cannot be stopped. For real money that needs an open debate, not a quiet default. One possible middle way is a pause that only stops
new deposits and locks, never withdrawals.
