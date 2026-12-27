# Parivault V3 demo kit

Draft materials for review. Record the branch that contains the features shown. Verify the public links again before submission.

## Three-minute screen recording

| Time | Screen action | Voiceover |
|---|---|---|
| 0:00–0:18 | Show the first screen with the glass kingfisher, then the Challenge. | Imagine your fund owes everyone their money, but only part is available today. If you can see others leaving and early withdrawals get paid first, would you wait? |
| 0:18–0:43 | Choose **Take out everything**. Pause on the three outcomes. | I’ve asked for one hundred thousand simulated USDC. In the queue, my place in line decides what I get. The other two funds give everyone in this round the same fraction of their request. Look at the matching payouts. |
| 0:43–1:00 | Point to public shares and Parivault. | Public batching still broadcasts demand. With Zama, each browser encrypts two amounts. The contract adds requests and calculates a common share while the amounts stay encrypted. You still see the wallet and time. |
| 1:00–1:25 | Zoom in on the statement. Select **See what happens next**. | Part of the gross allocation funds credits for people who stay. The statement separates that cost from rounding and the amount I keep in the fund. Here the lock returns, and the simulation requests the outstanding amount again. Recovery depends on available cash. |
| 1:25–1:50 | In the Lab, pause at a close and track one investor. Switch to a scenario without recovery. | The timeline separates cash from locked assets. I can follow one person through the same shock in each fund. A fund may cover its obligations and still lack cash today. If the lock never returns, the shortfall can persist. |
| 1:50–2:15 | In Privacy, compare two roles, then show the public access-list check. | Changing roles demonstrates the rules. This separate check asks the real access list about the fund's encrypted cash. It can show permissions without exposing the balance. Small groups still face inference risks. |
| 2:15–2:43 | In Proof, read the chain, block and status. Open the V3 explorer link and evidence list. Show round 1 in the list of closed rounds. | Here is how to inspect the deployment. Match the address to the source record and read each result separately. A chain read, a test on a fork and a simulated outcome answer different questions. A keeper wallet with no special rights published the totals of round 1. They read zero, because fewer than three wallets withdrew. |
| 2:43–3:00 | State the actual receipt status. Return to the first screen. | This is an unaudited testnet prototype with simulated assets and interest. Try the same decision yourself. Change your place in line, then ask which information other investors really need to see. |

## Recording checklist

- [ ] Use a fresh profile, disconnect wallets and disable notifications. Hide bookmarks, personal identifiers and private balances.
- [ ] Record at 1920 × 1080 or better. Check that the receipt decimals, network and source address are legible at playback size.
- [ ] Rehearse the first seeded choice on a fresh load. Pre-open the Lab, Privacy and Proof pages. Confirm the exact build and date.
- [ ] Keep simulation labels visible. If live access fails, show the unavailable state. If receipts are pending, say so explicitly.
- [ ] Only show explorer receipts you matched to V3. Never sign or submit anything for this recording.
- [ ] Review captions, cursor movement and audio. Trim pauses to keep the final cut within three minutes.

## HackQuest submission description

Parivault is a confidential withdrawal fund on BNB testnet. A sudden rush to leave can turn liquidity into a race.
We batch requests so every holder in the same round receives the same proportional allocation. Zama FHEVM computes that
allocation over encrypted demand. The Bank Run Challenge lets judges compare three settlement systems without a wallet,
reconcile a payout and replay recovery. The Privacy and Proof pages separate simulated roles from public permission checks,
source records and available transaction evidence. V3 uses test tokens, simulated interest and time locks. It remains unaudited.

## Technical pitch

Each move carries encrypted deposit and withdrawal inputs, including zero values. The fund accumulates encrypted totals.
At close, bounded fixed-point division computes a fill ratio in steps of 1/4096. Closing work is independent of the holder count.
Each settlement applies the stored rate to one holder. The contract makes a solvency bit publicly decryptable while masking
small-group aggregates. The [judge FAQ](JUDGE_GUIDE.md#questions-we-expect) covers inference and trust assumptions.

## X announcement draft

A fund runs short. Does your place in line decide what you get?

In Parivault, everyone in a round gets the same share of what they asked for. Zama FHE keeps the amounts encrypted. Live on BNB testnet.

Play the bank run, no wallet needed:
https://parivault.vercel.app/#challenge
