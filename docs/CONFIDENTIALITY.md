# Confidentiality

Who can read what. The [privacy page](https://parivault.vercel.app/#privacy) shows the same rules for one invented round, and asks
the live chain about the real fund. Attacks and leaks are in the [threat model](THREAT_MODEL.md).

| | You | Another investor | The council | Anyone |
|---|---|---|---|---|
| Which wallets moved, and when | Yes | Yes | Yes | Yes |
| Whether a move was a deposit, a withdrawal or blank | Yours | No | No | No |
| Your deposit, request, position and payout | Yes | No | No | No |
| The share paid in a round | From your own payout, if you withdrew | The same | No | No |
| Round totals, when three or more withdrew | After the delay | After the delay | At the close | After the delay |
| Round totals, when fewer withdrew | Reads zero | Reads zero | Reads zero | Reads zero |
| The cash there is now | No | No | No | No |
| The amount the council suggested to lock | No | No | Yes | No |
| The amount that was really locked | No | No | No | No |
| Whether the fund holds what it owes | Yes | Yes | Yes | Yes |

## How it is enforced

Every encrypted number has a list of addresses that may decrypt it, kept by Zama's contract on BNB testnet. The fund adds you to the
list of your own numbers and nobody else. Zama's key network checks that list, so neither our website nor our keeper can open an
amount for somebody who is not on it.

Two kinds of numbers are opened to everyone: the solvency answer at each close, and round totals after the delay.

## Things we do so that numbers do not leak sideways

- Deposits, withdrawals and blank moves use one function, write the same storage and make the same token call.
- Errors never depend on an encrypted amount. A deposit that does not fit moves zero and says nothing.
- A total over one or two people is replaced with zero before anyone may read it.
- The answer to "was my deposit accepted" does not depend on anyone else's deposit in the same round.
- Interest has one public rate, so nobody can work out from it how much is locked.
- Numbers in URLs, logs and analytics: there are none. The site has no analytics, and amounts are only decrypted in your browser.

## What encryption does not hide

Your address, the time, and that you used the fund. Turning public USDC into private USDC shows the amount, because the token works
that way. Someone who does both within a minute can be guessed at.
