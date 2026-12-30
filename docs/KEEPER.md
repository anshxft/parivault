# The keeper

Does the fund's routine work, so that nobody has to press the buttons. It has no special rights: everything it sends can be sent by
anyone, and if it stops, the fund page shows the same buttons to everybody.

## What it does, in this order

1. Returns locked money whose time is up.
2. Closes a round whose time is up. It leaves an empty round alone, unless a lock waits to start.
3. Starts an announced lock. It lapses four round lengths after the round of its announcement closed, which is 20 minutes on
   testnet. The hosted keeper has no wallet, and up to 30 minutes can pass between two looks, so do not rely on it for this: keep one
   running with `--watch`, or press the button on the fund page.
4. Publishes totals once the delay has passed.
5. With `--pay-holders`, also collects for everyone who is waiting. That costs one transaction for each of them.

It reads the chain, tries each transaction without sending it, sends it, and waits for two confirmations. It works out what is due
from the chain each time and keeps nothing on disk, so it can be stopped and started at any point.
It leaves an endpoint that is stuck on an old block, and connects again after three failures in a row.
If an earlier transaction never gets through, the next one takes its place at twice the fee, so only one of the two can happen.

## Try it

```sh
cd keeper
npm ci
npm start                                      # shows what is due on the live fund, sends nothing
npm start -- --send --account <wallet name>    # sends it, from a wallet made with `cast wallet new` or `cast wallet import`
npm start -- --help
```

## The hosted one

The site's own host looks at the fund. `web/vercel.json` starts `web/api/keep.ts` every 15 minutes, up to 15 minutes late. It has no
public address and no wallet, so it can send nothing. It notes when it looked and what was due, and the proof page shows that through
`/api/keeper`. The note sits in a cache that may forget it. The page then says that there is no record.

`/api/health` answers 200 while the last look is recent and nothing has been due for over an hour, and 503 with the reason otherwise. It
is made for an uptime monitor. None is connected yet: see the [runbook](RUNBOOK.md#how-to-notice).

Schedules are a beta feature of Vercel. The free plan allows 5,000 runs a month and this uses about 3,000. Past the limit Vercel skips
runs and charges nothing.

## Send by hand from GitHub

`.github/workflows/keeper.yml` does one round of work when somebody starts it. It used to run on a schedule, which GitHub started
hours late, and GitHub's terms ask not to use Actions as part of an application. With `--wait 8` it stays for a job that is due within
eight minutes. Without a wallet it only looks and reports. To let it send:

1. Make a wallet for it that holds only a little test BNB. Do not use one of the council's.

   ```sh
   cast wallet new keeper
   ```

2. In the repository settings, under *Secrets and variables*, *Actions*, add two secrets. `KEEPER_KEYSTORE` is the content of
   `~/.foundry/keystores/keeper`. `KEEPER_PASSWORD` is its password.
3. Start the workflow *Keeper* once by hand and read its summary.

This is set up for the live fund, with the wallet `0xFd59E62DF9C075F2411183816142651d4399b1da`. On 27 December 2026 it
[published the totals of round 1](https://testnet.bscscan.com/tx/0x940b3cbb0bc7ff776da5da2f94ce696532c07864bfd02395a609ccdff8bc5bc0).
Both totals read zero, because fewer than three wallets withdrew in that round. `evidence/keeper-run.json` has the details, and
`node evidence/validate.mjs --live` checks them. Nothing starts it by itself, so between two runs the buttons on the fund page do the work.

## Host it yourself with Docker

```sh
cd keeper
printf '%s' 'the password' > wallet-password.txt && chmod 600 wallet-password.txt
docker compose up -d --build
curl http://127.0.0.1:8080/health
```

Password and wallet file are mounted read-only and are not part of the image. The container runs as user 1000, which has to be able
to read both.

## When something is wrong

`/health` answers 200 while all is well, and 503 with the reason otherwise. `/metrics` has the same numbers for Prometheus.

| What you see | What it means | What to do |
|---|---|---|
| No complete look for three minutes | The endpoints do not answer. It tries the next one and waits longer each time, up to 5 minutes | Give it another with `--rpc <url>`, more than once if you like |
| The wallet is out of test BNB | It stops sending and keeps looking. `roundsOfGasLeft` warns you before | Send it a little from a faucet |
| "skipped, somebody else was faster" | Another keeper or a visitor did the same job first | Nothing. This is not counted as a failure |
| A transaction failed | The work is still due. It looks again and carries on | Read the log if it happens twice |
| "the fund refuses it, and it is still due" | The fund said no before anything was sent. Once can be an endpoint that is a block behind | If it stays for a few minutes, press the button on the fund page and read the reason there |
| "took its place" | Another program with the same wallet used the number of this transaction | Give every keeper a wallet of its own |
| A transaction is stuck | The next look sends it again under the same number for twice the price, and doubles that up to three times if the network wants more. It never pays more than the wallet has | Nothing, unless it lasts |
| It asks to try later | Zama's network is at its limit for this block | Nothing. It tries again |
| It does not start | The chain is not BNB testnet, or the password is wrong | It says which |

It stops cleanly on Ctrl+C or `docker stop`, after the transaction it is waiting for. That can take three to four minutes, and `compose.yml` allows for it.
With plain `docker stop`, add `--time 240`.

## A stolen keeper wallet

Loses its own test BNB and nothing else. Make a new one and replace the secrets.
