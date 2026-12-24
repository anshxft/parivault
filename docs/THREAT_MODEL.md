# Threat model

Scope: `Parivault.sol`, `Council.sol` and `EncryptedRatio.sol` in `contracts/src`. This is our own review, not an external audit.

## What the fund protects

1. How much each person deposits, holds, requests and receives.
2. Whether a transaction was a deposit, a withdrawal or neither.
3. Equal treatment: every request in a round is filled at the same ratio.
4. Money: the fund never owes more than it holds.

## Who we assume is hostile

| Actor | Can do | Cannot do |
|---|---|---|
| Observer | See wallet addresses, times and which round | Decrypt amounts or tell the direction of a move |
| Holder | Decrypt their own amounts, use many wallets, time their moves | Decrypt anyone else's amounts |
| One council member | Suggest a lock, read totals when at least three wallets withdrew or deposited | Lock anything alone |
| Two council members | Lock liquidity up to what was liquid at the last seal | Withdraw holders' money, stop disclosure, decrypt a holder's own amounts |
| Anyone | Close a finished round, settle anyone, return matured tranches, publish totals after the delay | Change the ratio or redirect a payout |

We trust Zama's coprocessor, key management network and relayer, the cUSDC token contract, and BNB Chain.

## Found and fixed: the deposit limit leaked other people's deposits

**Problem.** The fund rejected a deposit that did not fit under its capacity, comparing it with the live encrypted
total. The depositor learns whether their own deposit was accepted. By depositing 2^50, 2^49, 2^48 and so on, an
attacker with enough tokens could read the total bit by bit, and so read a deposit made in the same round. Our test
recovered deposits of 250 and 777 USDC exactly.

**Fix.** Acceptance now depends only on the public move count, a fixed limit per deposit, and the total at the last
seal. Nothing from the open round is involved. `test_depositLimitDoesNotRevealOtherDeposits` runs the attack.

**What it costs.** One deposit is limited to 137,438 USDC, and each move reserves that much room until the round closes.

## Found and fixed: blank moves could expose a lone leaver

**Problem.** Totals open only when at least three wallets took part. Blank moves counted as taking part. If one person
withdrew and two others sent blank moves, the total was that one person's amount. The manager could read it when the
round closed, and everyone could after the delay. The manager could read a lone deposit the same way, from the liquid
balance. Our tests recovered 77 and 500 USDC exactly.

**Fix.** The contract now counts, in encrypted form, how many wallets really withdrew and really deposited. Below three,
the matching totals are replaced with zero before anyone may read them. The manager can no longer read the size of a
lock after it is trimmed. `test_blankMovesDoNotExposeALoneLeaver` and
`test_blankMovesDoNotExposeALoneDepositToTheManager` cover both.

**What it costs.** Quiet rounds publish zeros, which readers must not take to mean that nobody withdrew. A wallet is
counted by its first move of the round, so a blank move followed by a withdrawal is not counted.

## Found before release: ways to take or read the interest

The first draft of the interest paid a fixed amount whenever a lock ended. Three things were wrong with it, and none was ever
deployed.

| Problem | What the contract does now | Test |
|---|---|---|
| Locking nothing many times paid many times | Interest runs by the clock while anything is locked | `test_manyLocksEarnNoMoreThanOne` |
| A deposit made just before a lock ended took interest for the whole term | Interest is added before each deposit | `test_depositJustBeforeTheLockEndsEarnsNothingForThePast` |
| Interest on the locked amount, or a check against the real total, would tell holders those amounts | One public rate, and a reserve checked against public numbers | `test_interestTellsNothingAboutLocksOrOtherHolders` |

The council can hand the fund an amount that is already encrypted. The fund refuses one the council was not given. Otherwise it
could pass in a holder's position and learn about it. `test_managerCannotPassInSomeoneElsesNumber` covers this.

## Affected deployment

`0xd3b3aE60298D35F65136689b1f3C28814B19FE0e` on BNB testnet runs the code from before both fixes and is retired. The app
uses `0xF2ea2179422ACbd8caa2E85739901b9363f2EccF`, which has both fixes and
the council. `0xdE03727BeE1e94451dD5C4189350645292cbD4fa` was the version in between: safe from both leaks, with a single manager and no interest.
`test_liveFundRunsThisSource` checks that the code of the fund in use is identical to what this source compiles to.
The source is also [verified on Sourcify](https://repo.sourcify.dev/97/0xF2ea2179422ACbd8caa2E85739901b9363f2EccF).

## Known limits

| Limit | Why it remains |
|---|---|
| In a quiet, short round, a large holder can estimate the only other deposit from their own payout | Any payout that depends on a shared pool says something about the pool. Blank moves do not help here; more real depositors do. Covered by `test_knownLimit_quietRoundRevealsALoneDepositToALargeHolder` |
| Anyone can learn a sealed round's fill ratio with a tiny withdrawal | The exit cost makes acting on it expensive. It does not hide it |
| Someone who sends thousands of moves in one round can learn the last sealed total to the nearest 137,438 USDC | It reveals a coarse fund total, not a person |
| About 8,000 moves in one round stop further deposits until it closes | Deposits then move zero and no money is lost. Withdrawals still work |
| One person can use two extra wallets with tiny real withdrawals to open a round's total, then subtract their own | The chain cannot tell people apart. A higher minimum makes it cost more, not impossible |
| Two council members can lock liquidity during an open round and lower its fill | Limited to liquidity at the last seal. The unfilled part stays in the holder's position |
| Council members who also hold a position can earn exit costs caused by locking, and interest by locking next to nothing | Exit costs are at most 6.06% of each payout. Interest is limited to the public rate and the reserve |
| Council members know the amount they suggested, and so the most that was locked | They need it to decide. The amount after trimming stays hidden from them |
| Many moves use up the interest reserve faster | The worst case is counted per move, so somebody can spend fees to end the interest early. Nobody's deposit is touched |
| Someone depositing between a short seal and the next one shares the credit | Credit goes to whoever holds at the next seal |
| Converting to and from private USDC shows the amount | This is how the token works |
| The solvency check covers tokens in the contract | It says nothing about the value of real assets. Tranches are time locks in this version |

## The keeper

`keeper` has no special rights. Everything it sends can be sent by anyone, so a stolen keeper wallet loses its own test BNB
and nothing else. Use a wallet that is not on the council. Its key stays in Foundry's encrypted file and is opened in memory with a password. It refuses to run on
any chain other than BNB testnet or a local one. If it stops, rounds stay open until someone closes them, and no money is lost.

## Checks run

- 62 local tests, including the attacks above and fuzzing over the full deposit range.
- One of them runs the fund beside a second version of its rules, written separately in plain numbers. Five people make random
  deposits, withdrawals and blank moves over six rounds, with locks in between, 24 times over. Every balance, payout, published
  total and hidden running total has to match. Five deliberate bugs in the contract were each caught.
- Twelve deliberate breaks of the interest, the exit cost and the council. Two of them got through at first, so the tests were
  extended. All twelve are caught now.
- Three tests against a copy of live BNB testnet. Two play whole rounds under the real computation limits. The third rebuilds
  the fund from this source and checks that the live address holds the same code.
- 24 keeper tests, and a full shortage on a local chain: three deposits, a lock, three withdrawals, then the keeper closes,
  pays, returns the lock and opens the totals. Everyone received the same amount and the published total matched.
- The same three-wallet shortage on a private copy of BNB testnet, with every amount encrypted by Zama's real service. This
  covers the transactions, the proofs and the computation limits. Zama does not decrypt what exists only in a copy, so it
  says nothing about the amounts. Those are compared in the local tests.
- Slither 0.11.6: 31 findings, none exploitable on review. 16 are ignored return values, 6 are state or events after calls to
  contracts that do not call back (Zama's coprocessor, and the fund for the council), and 6 are uses of block time for timers.
  The other 3 are in the interest arithmetic: a remainder it takes for a random number, a division before a multiplication that
  rounds on purpose, and a comparison with zero.
