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
| Two council members | Announce a lock two rounds ahead, up to what was liquid at the last seal less the reserve | Withdraw holders' money, stop disclosure, decrypt a holder's own amounts |
| Anyone | Close a finished round, settle anyone, start announced locks, return matured ones, publish totals after the delay | Change the ratio or redirect a payout |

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

**Problem.** Totals open only when at least three wallets took part. Blank moves counted as taking part. If one person withdrew and
two others sent blank moves, the total was that one person's amount. The manager, a single address in that version and the council
today, could read it when the round closed, and everyone could after the delay. The manager could read a lone deposit the same way,
from the liquid balance. Our tests recovered 77 and 500 USDC exactly.

**Fix.** The contract now counts, in encrypted form, how many wallets really withdrew and really deposited. Below three,
the matching totals are replaced with zero before anyone may read them. The manager can no longer decrypt the size of a
lock after it is trimmed. A later round can still give the liquid balance away: see the first of the [known limits](#known-limits). `test_blankMovesDoNotExposeALoneLeaver` and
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

The first version, `0xd3b3aE60298D35F65136689b1f3C28814B19FE0e` on BNB testnet, runs the code from before both fixes and is retired.
Every later one has them. The versions are listed in [Deployment](DEPLOYMENT.md).

## Found and fixed: a lock could take cash from people who had already asked

**Problem.** In version 2, two council members could lock cash while a round was open. Requests already made were then paid a smaller
share. Nobody lost money, but the council could turn a normal round into a short one, and members who stayed earned the exit costs.

**Fix.** A lock is announced two rounds before it starts, a reserve stays in cash, and an unused announcement lapses.
`CommitmentsTest` covers each rule.

## Found and fixed before release: notice that was no notice

**Problem.** Our own review of version 3 found that a lock could start one round after its announcement. Two council members could wait
until a round took no more moves, announce, close it and start the lock, all within seconds. An announcement could also wait for a
bad day, because a round nobody joins stays open for as long as nobody closes it.

**Fix.** A lock starts two rounds after its announcement, so one whole round lies in between. It lapses four round lengths after
the close of the round it was announced in, so holding the round of notice open no longer helps. `test_aLastMinuteAnnouncementLeavesTimeToLeave`, `test_anAnnouncementCannotWaitInAnEmptyEpochOfNotice`

## Found and fixed: the last to join a late round knew more

**Problem.** Until version 3 a round took moves until somebody closed it. If nobody did for an hour, people could wait, watch how many
wallets moved, and then decide.

**Fix.** No moves after the time is up. `test_nobodyJoinsARoundAfterItsTimeIsUp`

## Known limits

| Limit | Why it remains |
|---|---|
| With three tiny deposits, a council member can read the cash left at any close. Two readings with nobody else in between give a lone deposit, a lone payout or the size of a lock | The threshold counts the depositors of one round, but the cash is a running balance over all of them. Found in review on 30 December 2026, after the contract went live. Every version has it. No money is at risk, and only the three council members can read it. A new version should stop showing this number, or show it only rounded. `test_knownLimit_councilReadsAnOldLoneDepositWithThreeTinyOnes`, `test_knownLimit_councilReadsALonePayoutBetweenTwoReadings`, `test_knownLimit_councilWorksOutWhatWasLockedFromTwoReadings` |
| In a quiet, short round, a large holder can estimate the only other deposit from their own payout | Any payout that depends on a shared pool says something about the pool. Blank moves do not help here; more real depositors do. Covered by `test_knownLimit_quietRoundRevealsALoneDepositToALargeHolder` |
| Anyone can learn a sealed round's fill ratio with a tiny withdrawal | The exit cost makes acting on it expensive. It does not hide it |
| Someone who sends thousands of moves in one round can learn the last sealed total to the nearest 137,438 USDC | It reveals a coarse fund total, not a person |
| About 8,000 moves in one round stop further deposits until it closes | Deposits then move zero and no money is lost. Withdrawals still work |
| One person can use two extra wallets with tiny real withdrawals to open a round's total, then subtract their own | The chain cannot tell people apart. A higher minimum makes it cost more, not impossible |
| A lock lowers the share of the round it starts in, also for people who asked earlier in that round | Everyone could see it coming for a whole round, a quarter of what is owed stays in cash, and the unfilled part stays in the holder's position |
| Whoever starts an announced lock chooses the moment until it lapses, or lets it lapse if nobody else does | Anyone can start it, so nobody can hold it back alone. If nobody closes the round of notice when it is due, the lock can lapse, and the council announces again. `test_knownLimit_aLockLapsesIfNobodyClosesTheEpochOfNotice` |
| An announcement does not age while the round it was made in stays empty and open | A whole round of notice still follows, so it gives the council nothing over announcing again. `test_knownLimit_anAnnouncementWaitsWhileItsOwnEpochIsOpen` |
| Council members who also hold a position can earn exit costs caused by locking, and interest by locking next to nothing | Exit costs are at most 6.06% of each payout. Interest is limited to the public rate and the reserve |
| Council members know the amount they suggested, and so the most that was locked | They need it to decide. They cannot decrypt the amount after trimming, only work it out as in the first line |
| Many moves use up the interest reserve faster | The worst case is counted per move, so somebody can spend fees to end the interest early. Nobody's deposit is touched |
| Someone depositing between a short seal and the next one shares the credit | Credit goes to whoever holds at the next seal |
| Converting to and from private USDC shows the amount | This is how the token works |
| The solvency check covers tokens in the contract | It says nothing about the value of real assets. Tranches are time locks in this version |

## The keeper

`keeper` has no special rights. Everything it sends can be sent by anyone, so a stolen keeper wallet loses its own test BNB
and nothing else. Use a wallet that is not on the council. Its key stays in Foundry's encrypted file and is opened in memory with a password. It refuses to run on
any chain other than BNB testnet or a local one. If it stops, rounds wait until someone closes them, and no money is lost.

## The website

No other site can show ours in a frame, so nobody can lay their own page over our wallet buttons. The browser is also told to run
only scripts from our own host. A script that somebody manages to write into the page does not start. The browser tests open every
page under this rule, and a real encryption for BNB testnet worked under it in Chromium and WebKit on 27 December 2026. Three
exceptions remain: compiled code for the encryption, workers that the encryption builds itself, and styles written into the page.
Connections may go to any address over https, because Zama says where its public keys are and can move them. The rules are in
`web/vercel.json`. React escapes the text the site shows. None of this stops a wallet extension that is itself harmful.

## Checks run

Everything we run, and how to repeat it, is in [Testing](TESTING.md). The results are in the [evidence folder](../evidence). In short:
unit and attack tests, a second version of the rules in plain numbers, random calls with the books checked after each, 40
safeguards taken out one at a time, each noticed by a test, and a proof of the arithmetic, on formulas we wrote from the code.

Slither 0.11.6 gives 35 findings on version 3, none exploitable on review. 16 are ignored return values, 8 are about block time, 7 are
state or events after calls to contracts that do not call back, 3 are in the interest arithmetic, and one is an array it calls unset.
[reviewed.json](../contracts/review/reviewed.json) lists every one with the reason, and GitHub fails on a new one.

How to report a problem is in [SECURITY.md](../SECURITY.md). What to do when something breaks is in the [runbook](RUNBOOK.md).
