# Judge guide

## In 60 seconds, without a wallet

1. [Take the challenge](https://parivault.vercel.app/#challenge). You have 100,000 USDC in a fund that is short of cash. One
   click shows what your decision does in three funds: an open queue, public equal shares, and Parivault.
2. [Look at a round as somebody else](https://parivault.vercel.app/#privacy). Try to read an amount as a stranger. Further down,
   your browser asks the live chain who may decrypt the fund's cash.
3. [Check the fund](https://parivault.vercel.app/#proof). Block, source, solvency and keeper, each with its real state. What has
   not happened yet says "Not yet".

## In three minutes, for engineers

| Minute | Look at | Why |
|---|---|---|
| 0:00 | [`seal` in Parivault.sol](../contracts/src/Parivault.sol) | One transaction closes a round for any number of people, on encrypted totals |
| 0:40 | [EncryptedRatio.sol](../contracts/src/EncryptedRatio.sol) | FHEVM cannot divide by an encrypted number. This does it, two bits at a time where that shortens the chain |
| 1:10 | [Benchmarks](BENCHMARKS.md) | The longest chain in `seal` went from 4.71M to 3.93M of the 5M allowed. All its work together is 18.13M of 20M |
| 1:40 | [Threat model](THREAT_MODEL.md) | Two leaks we found in our own fund, with the tests that replay them |
| 2:20 | [mutations.json](../evidence/mutations.json) | 40 safeguards taken out one at a time, and the test that noticed each |
| 2:40 | [Limitations](LIMITATIONS.md) | What we would not claim |

To run the tests yourself: [Testing](TESTING.md).

## Questions we expect

**Why not just pay everyone the same share in public?** That fixes the race and nothing else. Each request is still visible as it
arrives, and seeing others leave is what makes people leave. The lab puts both next to each other: the payouts are the same, and
only what others can see differs.

**Would a commit and reveal scheme do?** The amounts would become public at the reveal, and the contract could only add them up
after that. Someone who does not reveal would hold up the round.

**Would zero-knowledge proofs do?** They can prove a sum that somebody knows. Here nobody should know it. The fund has to add up
and divide numbers that belong to different people.

**Who can decrypt?** Only addresses on Zama's access list for that number. For your balance that is you. The key itself is split
among the operators of Zama's key network, and we trust them not to work together.

**What does the council know?** The totals of a round in which at least three wallets withdrew or deposited, and the amount it
suggested to lock. Not the cash there is now, not what was really locked, and nobody's amounts.

**Is the interest real?** No, it is play money at one public rate. The rate says nothing about how much is locked, and the reserve
behind it would be [too expensive with real money](MAINNET_READINESS.md#the-interest-reserve).

**Can somebody measure the share by withdrawing a cent?** Yes. We say so in the threat model. Acting on it costs up to 6% of the
payout, which goes to those who stay.

**Is this Silicon Valley Bank on a chain?** No. It is the same mechanism, without a bank, deposit insurance or a central bank.

**Is it ready for real money?** No. [Mainnet readiness](MAINNET_READINESS.md) lists what is missing, an outside audit first.
