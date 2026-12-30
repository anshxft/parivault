# Confidentiality

Who can read what. The [privacy page](https://parivault.vercel.app/#privacy) shows the same rules for one invented round, and asks
the live chain about the real fund. Attacks and leaks are in the [threat model](THREAT_MODEL.md).

| | You | Another investor | The council | Anyone |
|---|---|---|---|---|
| Which wallets moved, and when | Yes | Yes | Yes | Yes |
| Whether a move was a deposit, a withdrawal or blank | Yours | No | No | No |
| Your deposit, request, position and payout | Yes | No | No | No |
| The share paid in a round | From your own payout, if you withdrew | The same | No | No |
| Total requested and paid, at least three withdrawing wallets | After disclosure | After disclosure | After close and access grant | After disclosure |
| Closing liquidity, at least three depositing wallets | No | No | After close and access grant | No |
| The cash there is now | No | No | No | No |
| The amount the council suggested to lock | No | No | Yes | No |
| The amount that was really locked | No | No | Not directly, see below | No |
| Whether the fund holds what it owes | Yes | Yes | Yes | Yes |

## How it is enforced

Every encrypted number has a list of addresses that may decrypt it, kept by Zama's contract on BNB testnet. The fund adds you to the
list of your own numbers and nobody else. Zama's key network checks that list, so neither our website nor our keeper can open an
amount for somebody who is not on it.

At close, the solvency flag becomes publicly decryptable. The fund masks each aggregate independently before authorizing
access. Below the relevant threshold, it substitutes zero. A zero therefore cannot establish that nobody withdrew or deposited.
If the round had fewer than three moves, public disclosure reverts altogether. Otherwise anyone can call `disclose` after the
delay. See [the disclosure checks and _showTotals](../contracts/src/Parivault.sol).

The role switcher illustrates permissions with an invented round. The live probe checks selected addresses against the access list
for one encrypted handle. It never asks to decrypt that balance. A failed request gives no information about permission.

## What the council can work out

Closing liquidity is a running balance. The threshold counts only the wallets that deposited in the round that closed, so three
deposits of one unit open it, and anybody can make those with three wallets. A council member can then compare two rounds. If nobody
else moved in between, the difference is one person's deposit or payout, or the size of a lock, even where that round's own totals
read zero. The more people move, the less it says. Treat closing liquidity as something the council can always see. We found this
after the contract went live. It cannot be changed, so it is a [known limit](THREAT_MODEL.md#known-limits) with three tests.

## Things we do so that numbers do not leak sideways

- Deposits, withdrawals and blank moves use one function, write the same storage and make the same token call.
- Errors never depend on an encrypted amount. A deposit that does not fit moves zero and says nothing.
- A requested or paid total over one or two people is replaced with zero before anyone may read it.
- The answer to "was my deposit accepted" does not depend on anyone else's deposit in the same round.
- Interest has one public rate, so nobody can work out from it how much is locked.
- Numbers in URLs, logs and analytics: there are none. The site has no analytics, and amounts are only decrypted in your browser.

## What encryption does not hide

Your address, the time, and that you used the fund. Turning public USDC into private USDC shows the amount, because the token works
that way. Someone who does both within a minute can be guessed at.
