# Judge guide

## In 60 seconds, without a wallet

1. [Take the challenge](https://parivault.vercel.app/#challenge). You have 100,000 USDC in a fund that is short of cash. One
   click shows what your decision does in three funds: an open queue, public equal shares, and Parivault.
2. [Look at a round as somebody else](https://parivault.vercel.app/#privacy). Try to read an amount as a stranger. Further down,
   your browser asks the live chain who may decrypt the fund's cash.
3. [Check the fund](https://parivault.vercel.app/#proof). Match the V3 address on BNB testnet. Separate the
   latest block from the snapshot date and open the receipts of the run that was played there: three rounds, 35 transactions.

The foot of each page leads to the next of these stops, and the last one is the live fund. Nothing on the way needs a wallet.

For a narrated walkthrough, see the [three-minute script](DEMO_KIT.md) and [user guide](USER_GUIDE.md).

## In three minutes, for engineers

| Minute | Look at | Why |
|---|---|---|
| 0:00 | [`seal` in Parivault.sol](../contracts/src/Parivault.sol) | One transaction closes a round for any number of people, on encrypted totals |
| 0:40 | [EncryptedRatio.sol](../contracts/src/EncryptedRatio.sol) | FHEVM cannot divide by an encrypted number. This does it, two bits at a time where that shortens the chain |
| 1:10 | [Benchmarks](BENCHMARKS.md) | The longest chain in `seal` went from 4.71M to 3.93M of the 5M allowed. All its work together is 18.13M of 20M |
| 1:40 | [Threat model](THREAT_MODEL.md) | Two leaks we found in our own fund, with the tests that replay them |
| 2:20 | [mutations.json](../evidence/mutations.json) | 40 safeguards taken out one at a time, and the test that noticed each |
| 2:40 | [Limitations](LIMITATIONS.md) | What we would not claim |

For a walk through the code itself, open the repository in VS Code with the CodeTour extension and start *One request through
Parivault, for judges*. Its twelve steps follow one request, show the leak we could not close in this version, and end at the check of the evidence.

To run the tests yourself: [Testing](TESTING.md).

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

**Is it ready for real money?** No. [Mainnet readiness](MAINNET_READINESS.md) covers independent review, governance,
asset valuation and service outages.
