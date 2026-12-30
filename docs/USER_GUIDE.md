# Using Parivault V3

Use a desktop or phone browser. The first four activities need no connection to a wallet. The published site may lag this branch.
For a local build, replace the domain in each link with the local site and keep the hash.

## Compare the same decision three ways

1. Open the [Challenge](https://parivault.vercel.app/#challenge) and choose **Take out everything**. Your 100,000 USDC and
   the other participants are simulated. Watch how your queue position affects the first payout.
2. Compare public proportional settlement with Parivault. The same fill rule produces the same result. The public version
   exposes demand as requests arrive. Parivault processes encrypted demand.
3. Read **Value after settlement**. Gross includes the exit cost. What you receive now plus what you retain, the cost and
   rounding reconcile to your opening position. [Check the figures](ECONOMIC_MODEL.md#one-simulated-withdrawal).
4. Select **See what happens next**. The model assumes the lock returns and unfilled requests are made again.
   **Review first round** keeps this crowd. **Play again** draws another one.

## Change the assumptions

- In the [six-person demo](https://parivault.vercel.app/#demo), move the cash slider and choose **Close the round**.
  Repeat with enough cash for every request. The exit cost disappears at full allocation. **See the exact figures** shows
  every amount with all six decimals.
- In the [Lab](https://parivault.vercel.app/#lab), select a scenario, press **Play**, pause or use the timeline's arrow keys.
  Jump to a round, then use **Follow one investor** to compare payouts and amounts still inside. Switch to **What anyone can
  see**. Count visible moves, then consider how many might be blank. Compare a returning lock with one that never pays back.

## Inspect the public record

Open [Privacy](https://parivault.vercel.app/#privacy). Try reading the requested amount as **Another investor** and then as
**You**. A refusal says why, who may read the number and whether that ever changes. The role switch only changes the example.
**What opens, and when** puts the same rules in the order of time. Below it, the browser can read actual permissions on the
fund's cash handle.

In [Proof](https://parivault.vercel.app/#proof), check chain 97 and the [V3 address](DEPLOYMENT.md) first. Compare the latest
block with the evidence snapshot's block. Open Sourcify for source matching and BscScan for transactions. A keeper job can
succeed without a settlement. Before the first close there is no round solvency result to inspect. If a read fails, retry it
before drawing conclusions. Never count a fork or a missing receipt as a public settlement.

Amounts are rounded to the nearest cent. When rounding left something out, the exact amount stands beside it or one click away.
**Net allocation** is what the contract set aside for all withdrawals of a round, after the exit cost. It is not a list of what
people have collected, and the payouts can add up to a few millionths less.

On the fund page every closed round has one of four states:

| State | What it means |
|---|---|
| Closed, totals wait for the delay | At least three wallets moved. The totals can be published later |
| Totals can be published | The delay is over. Anyone with a wallet can publish them |
| Totals published | Anyone can read them. A total reads zero when fewer than three wallets withdrew |
| Totals hidden for good | Fewer than three wallets moved, so these totals are never opened |

A live round can appear before its saved report. Compare the round number and fund address before following a receipt.
A missing report leaves that part of the demo unconfirmed.

## Understand the Live Fund

The [Fund](https://parivault.vercel.app/#fund) uses BNB testnet and test tokens. Keep real funds out. If your wallet is on
another network, verify the network name and chain ID before switching. No site needs your recovery phrase or private key.

- Use a decimal point and up to six fractional digits. Enter 1.5 for one and a half USDC. Commas only group thousands.
- Use **Retry fund data** if the network read fails. This refreshes the display without submitting a transaction.
- Public test USDC and confidential USDC are separate balances. Wrapping a public token exposes the amount. A decryption
  permission signature is distinct from a transaction. Review the site, account and contract scope before signing.
- **Show my amounts** requests access to your own values. Hidden, loading and stale data have different meanings. Refresh a
  failed read before acting. If recording, keep private amounts hidden.
- A move can request a deposit, withdrawal or neither. Even a blank move records the address and time and can cost test gas.
  Closing sets the payout rate. Settlement delivers private tokens to the holder and returns the unfilled portion to the position.
- If confirmation stalls, check the transaction link and wallet activity before retrying. A timeout alone tells you nothing
  about whether a transaction landed. A successful transaction receipt alone does not reveal the encrypted amount moved.
- **Transactions in this tab** lists up to eight public submission hashes for the connected account and fund, newest first.
  Each submission links to BscScan, and the page asks the chain what became of it, also after you left the page and came back.
  While one is still on the way, a note says so, so that you do not send it twice. Clearing the list removes the local references only. If session storage is blocked,
  use your wallet history instead.
- Above the send button a note says how many other wallets moved in this round. An amount is always encrypted, but one that moves
  alone can be worked out later by the council: see [what it can work out](CONFIDENTIALITY.md). The note counts public moves only.
- **Pause motion**, at the foot of every page and in the phone menu, stops the films and the slow turn of the 3D door. The
  browser remembers it.
