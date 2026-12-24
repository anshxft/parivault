# Threat model

Scope: `contracts/src/Parivault.sol` and `EncryptedRatio.sol`. This is our own review, not an external audit.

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
| Manager | Lock liquidity up to what was liquid at the last seal, read totals when at least three wallets withdrew or deposited | Withdraw holders' money, stop disclosure, decrypt a holder's own amounts |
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

## Affected deployment

`0xd3b3aE60298D35F65136689b1f3C28814B19FE0e` on BNB testnet runs the code from before both fixes and is retired. The app
uses `0xdE03727BeE1e94451dD5C4189350645292cbD4fa`, which has both fixes.
`test_liveFundRunsThisSource` checks that its code is identical to what this source compiles to.
The source is also [verified on Sourcify](https://repo.sourcify.dev/97/0xdE03727BeE1e94451dD5C4189350645292cbD4fa).

## Known limits

| Limit | Why it remains |
|---|---|
| In a quiet, short round, a large holder can estimate the only other deposit from their own payout | Any payout that depends on a shared pool says something about the pool. Blank moves do not help here; more real depositors do. Covered by `test_knownLimit_quietRoundRevealsALoneDepositToALargeHolder` |
| Anyone can learn a sealed round's fill ratio with a tiny withdrawal | The exit cost makes acting on it expensive. It does not hide it |
| Someone who sends thousands of moves in one round can learn the last sealed total to the nearest 137,438 USDC | It reveals a coarse fund total, not a person |
| About 8,000 moves in one round stop further deposits until it closes | Deposits then move zero and no money is lost. Withdrawals still work |
| One person can use two extra wallets with tiny real withdrawals to open a round's total, then subtract their own | The chain cannot tell people apart. A higher minimum makes it cost more, not impossible |
| The manager can lock liquidity during an open round and lower its fill | Limited to liquidity at the last seal. The unfilled part stays in the holder's position |
| A manager who also holds a position can earn exit costs caused by locking | At most 3.125% of each payout |
| Someone depositing between a short seal and the next one shares the credit | Credit goes to whoever holds at the next seal |
| Converting to and from private USDC shows the amount | This is how the token works |
| The solvency check covers tokens in the contract | It says nothing about the value of real assets. Tranches are time locks in this version |

## The keeper

`keeper` has no special rights. Everything it sends can be sent by anyone, so a stolen keeper wallet loses its own test BNB
and nothing else. Its key stays in Foundry's encrypted file and is opened in memory with a password. It refuses to run on
any chain other than BNB testnet or a local one. If it stops, rounds stay open until someone closes them, and no money is lost.

## Checks run

- 40 local tests, including the attacks above and fuzzing over the full deposit range.
- One of them runs the fund beside a second version of its rules, written separately in plain numbers. Five people make random
  deposits, withdrawals and blank moves over six rounds, with locks in between, 24 times over. Every balance, payout, published
  total and hidden running total has to match. Five deliberate bugs in the contract were each caught.
- Six deliberate breaks of the new code. Each made at least one test fail.
- Three tests against a copy of live BNB testnet. Two play whole rounds under the real computation limits. The third rebuilds
  the fund from this source and checks that the live address holds the same code.
- 18 keeper tests, and a full shortage on a local chain: three deposits, a lock, three withdrawals, then the keeper closes,
  pays, returns the lock and opens the totals. Everyone received the same amount and the published total matched.
- The same three-wallet shortage on a private copy of BNB testnet, with every amount encrypted by Zama's real service. This
  covers the transactions, the proofs and the computation limits. Zama does not decrypt what exists only in a copy, so it
  says nothing about the amounts. Those are compared in the local tests.
- Slither 0.11.6: 24 findings, none exploitable on review. 13 are ignored return values of permission calls, 8 are calls to
  Zama's coprocessor, which does not call back, and 3 are uses of block time for round and lock timers.
