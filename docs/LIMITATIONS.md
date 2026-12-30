# Limitations

## Not real yet

- The slow assets are time locks. Nothing is invested, and the interest is play money. Its reserve rule would be
  [too expensive with real money](MAINNET_READINESS.md#the-interest-reserve).
- One person holds all three council wallets on testnet. That tests the code. It does not spread the power.
- Nobody outside the project has audited the contracts.
- A full shortage and its recovery have been played once on the public testnet, with [every receipt](../evidence/testnet-run.json).
  One person held all three wallets, so it proves the contract and says nothing about how strangers behave.

## What the design cannot do

- **Hide that you moved.** Your address and the time are public.
- **Hide a shortage from someone who tries.** A tiny withdrawal shows the share that was paid.
- **Protect a lone deposit from a very large holder.** In a quiet, short round they can work it out from their own payout.
- **Hide the cash from the council.** With three tiny deposits a member can read what is left after a close, and in quiet rounds
  work out one person's deposit or payout from it. Nobody can take money that way.
- **Tell people apart.** One person can use three wallets to open a round's total and subtract their own.
- **Replace lost money.** If a lock never returns, later rounds find less.
- **Stop fear.** We think people run less when they cannot watch each other. We have not shown it, and the simulator does not either:
  its people do the same in all three funds.

Each of these is explained in the [threat model](THREAT_MODEL.md).

## Numbers with an edge

- One deposit is at most 137,438 USDC, and the fund holds at most about 1.1 billion.
- About 8,000 moves fit in one round. After that, deposits move zero until it closes. Withdrawals still work.
- The share has steps of 1/4096, so a payout can be up to 0.025% of the request lower than exact division would give.

## Reading a failed check

Missing network data cannot establish zero rounds, solvency or an access denial. A closed round may lack a published total.
A matching deployment snapshot says nothing about later transactions. The Lab assumes the same actions across systems, and
a simulated lock return cannot establish recovery on testnet.

## Untested

Safari on a real iPhone, a real Android phone, and hardware wallets.
