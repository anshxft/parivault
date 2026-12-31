# Judge guide

## In 60 seconds, without a wallet

| Second | Open | Do |
|---|---|---|
| 0 | [The challenge](https://parivault.vercel.app/#challenge) | Choose **Take out everything**. The same decision runs in an open queue, public equal shares and Parivault |
| 25 | [Privacy](https://parivault.vercel.app/#privacy) | Try to read an amount as a stranger. Further down, the live chain says who may open the fund's cash |
| 40 | [Proof](https://parivault.vercel.app/#proof) | Open the shortage of 25 December 2026 on BscScan. It is at the top, with the job of the keeper |

With a minute more, the [lab](https://parivault.vercel.app/#lab) runs a whole crowd over many rounds. The home page and the foot of each page
show the same way through: challenge, lab, privacy, proof. Nothing on it needs a wallet.

For a narrated walkthrough, see the [three-minute script](DEMO_KIT.md) and [user guide](USER_GUIDE.md).

## Why only FHE works

To pay equal shares, a fund has to add up everybody's requests and divide its cash by the total. A public contract alone can only do that
by showing the requests. A zero-knowledge proof needs somebody who knows all of them, and a private server has to be trusted with them. With
FHE the contract adds and divides while every request stays encrypted, and each person opens only their own result.

| | Open queue | Public equal shares | Parivault |
|---|---|---|---|
| **Who sees a request** | Everyone, at once | Everyone, before the round closes | Only the person who made it |
| **Being first** | Decides who is paid | Makes no difference within a round | Makes no difference within a round |
| **Amounts** | Public | Public | Encrypted, also the payout |
| **When cash is short** | Some get everything, others nothing | The same share for everyone in the round | The same share for everyone in the round |

Public equal shares pay the same as Parivault. What FHE adds is that nobody sees who is leaving and with how much.

## In three minutes, for engineers

| Minute | Look at | Why |
|---|---|---|
| 0:00 | [`seal` in Parivault.sol](../contracts/src/Parivault.sol) | One transaction closes a round for any number of people, on encrypted totals |
| 0:35 | [EncryptedRatio.sol](../contracts/src/EncryptedRatio.sol) | FHEVM cannot divide by an encrypted number. This does it. The longest chain in `seal` went from 4.71M to 3.93M of the 5M allowed, and all its work is 18.13M of 20M. [Benchmarks](BENCHMARKS.md) |
| 1:05 | [Leaks we found](#leaks-we-found-in-our-own-fund) | Two are fixed and one is open, each with tests that replay the attack |
| 1:40 | [Proofs of the arithmetic](TESTING.md#the-arithmetic-is-proved) | Eight claims, for every amount up to 3.4 billion USDC and not only for the ones a test tries |
| 2:10 | [mutations.json](../evidence/mutations.json) | 40 safeguards taken out one at a time, and the test that noticed each |
| 2:35 | [What would need to change for real money](#what-would-need-to-change-for-real-money) | What we would not claim |

For a walk through the code itself, open the repository in VS Code with the CodeTour extension and start *One request through
Parivault, for judges*. Its twelve steps follow one request, show the leak we could not close in this version, and end at the check of the evidence.

To run the tests yourself: [Testing](TESTING.md).

## Leaks we found in our own fund

Nobody reported these to us. We attacked our own contract and wrote each attack down as a test.

| What leaked | Now |
|---|---|
| **The deposit limit.** By depositing ever smaller amounts and seeing which were accepted, an attacker with enough tokens could read somebody else's deposit in the same round. Our test recovered 250 and 777 USDC exactly | Fixed. `test_depositLimitDoesNotRevealOtherDeposits` |
| **Blank moves.** Totals opened at three wallets that moved, and blank moves counted. Two of them exposed a person who left alone | Fixed. The contract now counts, encrypted, who really withdrew. `test_blankMovesDoNotExposeALoneLeaver` |
| **The cash left at a close.** With three tiny deposits a council member can open it. Two readings with nobody else in between give away one person's amount | **Open.** Found after the contract went live, and it cannot be changed. `test_knownLimit_councilReadsALonePayoutBetweenTwoReadings` |

## Known limits of the privacy, in short

- Addresses and times are public. So is the amount when public USDC is turned into private USDC.
- Whoever withdraws even a little learns the share that was paid, and so whether the round was short.
- Totals open at three withdrawing wallets, and one person can own several. They can subtract their own.
- In a quiet round the council, or somebody with a very large position, can work out a single amount beside theirs.
- Zama's network holds the keys. Enough of its operators together could read everything, and if it stops nobody can leave.

The [threat model](THREAT_MODEL.md#known-limits) has all of them, with the reason each one remains.

## Questions we expect

**Who would try this first?** An administrator of a tokenized private credit fund that already accepts redemption requests
in windows. The administrator needs to reconcile each close. Investors want to check their own payout without announcing
their cash needs. A fund promising instant withdrawals would be a poor fit.

**How would you test adoption?** Run a parallel trial with synthetic requests and test tokens. Have an administrator
calculate one oversubscribed window independently. Ask holders to check their own payout, identify the amount still invested
and explain when they must request it again. Record reconciliation errors, time to collect and abandoned attempts.
Treat unexplained differences as a reason to stop. This is a proposed pilot. We have no adoption results to report.

**What risk remains?** Proportional settlement allocates available cash. It cannot replace a defaulted loan. A holder who
needs cash urgently bears the same exit cost as everyone else in that round. Delayed aggregates may also be too late for
a manager who needs intraday demand forecasts. These trade-offs matter before considering a live fund.

**What does FHE add?** Public batching already removes the advantage of being first within a round. Both proportional
columns use the same payout rule. FHE lets the fund total encrypted requests and divide by encrypted demand without
exposing the individual requests. The comparison holds user behavior constant. It cannot prove people will panic less.

**Where did the missing money go?** In the first simulated full request, the exit cost is 756.835937 USDC and rounding
accounts for another 0.000001. The [worked example](ECONOMIC_MODEL.md#one-simulated-withdrawal) reconciles the payout,
position and recovery. The maximum exit cost is about 6.1% of gross allocation.

**What is independently checkable?** Inspect the deployed source, block and address, then open individual receipts where
available. A matching file checksum establishes consistency with the index. It cannot establish that a transaction succeeded.
An encrypted payout's amount remains private even when the transaction succeeds.

**Why avoid a public reveal?** A public reveal exposes requests. A proof of a calculation still needs a way to compute over
inputs from multiple holders. Here the coprocessor performs the encrypted calculation directly.

**Who can decrypt?** Zama's access control grants permission per encrypted handle. The holder can read their own request and
payout. The fund can compute on them. The system relies on Zama's coprocessor, key network and relayer.

**Is the interest real?** No, it is play money at one public rate. The rate says nothing about how much is locked, and the reserve
behind it would be [too expensive with real money](MAINNET_READINESS.md#the-interest-reserve).

**What does the council know?** After close, anyone can call `shareTotals` to grant members access to masked aggregates.
The requested total and the net allocation require three withdrawing wallets. Closing liquidity requires three depositing wallets. Members can
read proposed lock amounts. They cannot decrypt the live cash balance or the locked amount. In quiet
rounds they can work out more than that from two closing balances, which is the first of the [known limits](THREAT_MODEL.md#known-limits).

**Can someone infer a shortage?** A withdrawal can reveal the approximate net rate to its holder. The exit cost can reach about 6.1% of the gross payout. Three wallets can also
belong to one person. Read the [threat model](THREAT_MODEL.md) before interpreting any privacy claim.

**Is it ready for real money?** No. The next section says what is missing.

## What would need to change for real money

It runs on a testnet with play money, one person holds all three council keys, and nobody outside has audited it. Before real money:

1. **A new version** that no longer shows the council the cash left at a close, pays interest from what the assets really bring, and has a
   higher minimum for opening totals.
2. **An outside audit** of that version, by people who know FHEVM.
3. **Three independent council members**, each with their own key and a public name.
4. **Real assets** instead of time locks, with a value that somebody independent reports.
5. **A plan for an outage** at Zama, and people on call.
6. **Legal advice.** A fund with investors is regulated almost everywhere.

None of this has started. [Mainnet readiness](MAINNET_READINESS.md) has the steps in order and what each one has to show.
