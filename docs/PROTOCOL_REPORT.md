# Protocol report

For whoever works on the website next. It says what the backend offers, what changed last, and what is still missing. No rule of the
fund and no line of `contracts/src` changed.

## Where it stands

| | State |
|---|---|
| Live contracts | Current, verified on Sourcify, same bytecode as this repository |
| ABI | No change |
| Rounds on the live fund | Four closed |
| Three rounds on public testnet | **Done** on 25 December 2026, 35 transactions in blocks 150,499,776 to 150,510,664, all successful |
| Hosted keeper | Looks only. Vercel starts it every 15 minutes. It has no wallet, so it sends nothing |
| Keeper with a wallet | **Used** on 27 December 2026, started by hand from GitHub. It published the totals of round 1 in block 150,880,065 |
| External audit | None |

## Addresses

BNB testnet, chain id 97. Explorer: `https://testnet.bscscan.com`.

| | Address |
|---|---|
| Fund | `0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83`, deployed in block 150366644 |
| Council, which is the fund's manager | `0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c` |
| Private USDC (ERC-7984, Zama's test token) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| Public play USDC | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` |

Endpoints: `https://bsc-testnet-rpc.publicnode.com`, then `https://data-seed-prebsc-1-s1.bnbchain.org:8545`, which answers no log
queries.

Transactions on the public chain so far, all from the deployment:

| What | Transaction |
|---|---|
| Deploy the fund | [0xfa3bd80f…](https://testnet.bscscan.com/tx/0xfa3bd80f4941214e0f5d81a4e54cc20622fb0c2f1f1f5bdaa0fe89c7bd2c0445) |
| Deploy the council | [0xd3b9625a…](https://testnet.bscscan.com/tx/0xd3b9625a685808c64ba26c58f66d34d70f1f13536fc1b9bf3c1ab6d081da571b) |
| Take play USDC for the interest | [0x1cb7a944…](https://testnet.bscscan.com/tx/0x1cb7a94485ec443d94f746de97304f2c52705210c99a208d528ad561c025ba40) |
| Allow the fund to take it | [0xce6e21c2…](https://testnet.bscscan.com/tx/0xce6e21c2ef6415db73a75c08cc4066627c6cefd10993d2a0576521a5b2fcf92e) |
| Put it in as interest | [0xc59e29ca…](https://testnet.bscscan.com/tx/0xc59e29cadc4e9d9b9d65485a08f18c540d68f60400a4806e46709b85b1448f36) |

Settings: rounds of 5 minutes, totals open 30 minutes after a close, locks of 1 hour, at least 3 wallets for a total, interest of
50,000 basis points a year from play money, reserve of 64/256.

## Rules of the money

Ratios are in 1/4096ths and round down. Amounts are in millionths of a USDC. `f` is the share of the requests that cash can fill.

| | Rule |
|---|---|
| Share filled | `f = min(1, cash / requested)`, one share for the whole round |
| Exit cost, `f` at least 1/3 | `f × (1 − f) / 32` of the request |
| Exit cost, `f` below 1/3 | `f × (2 − 4f) / 32` of the request |
| Paid | `request × (f − exit cost)` |
| Not filled | `request × (1 − f)` goes back to the position. There is no queue |
| Where the exit cost goes | To those who stay, at later closes, at most 1/64 of a position each time |
| Reserve | A lock cannot take cash below a quarter of what was owed at the last close. Withdrawals can |
| Lock | Starts exactly two rounds after its announcement. Lapses four round lengths after the close of that round |
| Limits | 137,438 USDC for one deposit. A round whose time is up takes nobody new |

The [economic model](ECONOMIC_MODEL.md) explains why, and [Confidentiality](CONFIDENTIALITY.md) lists who can read what. Nothing in
either changed. In short: which wallet moved and when is public. Amounts and the kind of move are not. Totals are public after the
delay, only for rounds with three or more wallets, and read zero unless three of them withdrew.

## The testnet run

One command played 35 transactions with three test wallets of one person:

```sh
cd keeper
npm run shortage -- --account breakwater --send --stay --recovery --low-fees --evidence ../evidence/testnet-run.json
```

| Part | What happens | What it has to show |
|---|---|---|
| Before | Three deposits, 2,100 USDC in all. One council member suggests a lock of 1,000 and another agrees | |
| Normal round | Wallet 2 takes 100 USDC | It is paid exactly 100 |
| Shortage | The lock has started. All three ask for everything | Everybody gets the same share of their request. The totals open after the delay |
| Recovery | The lock returns. Wallet 1 leaves with the rest, wallet 2 sends a blank move | Wallet 1 has nothing left in the fund |
| Books | Put in, against paid out and still there | The difference is no more than the exit cost and the interest allow |

- It needs about 0.0028 test BNB in all, and 0.0023 to start. Have 0.0033. It refuses to start the deposits without enough to reach the
  end of the shortage. If the money runs out after that, the same command goes on once there is more.
- `--low-fees` pays 0.05 gwei for steps that can wait. In a sample of 1,500 blocks two of eleven validators took that, at most 30
  seconds apart, but no example was larger than 0.54M gas, and a close needs 4.3M. If one does not get through within two minutes,
  it is replaced at the normal price and so is everything after it. Then the run costs up to 0.0045.
- It takes up to two hours. `--stay` waits for the clock and tries again for up to an hour if an endpoint is down. Stopped anywhere,
  the same command goes on from its diary. Do not stop it between the announcement and the start of the lock, or the lock can lapse.
- If wallet 2 cannot move for a whole round length, the normal round is given up to save the lock. The file then fails validation,
  because one of the three rounds is missing.
- Totals of the normal and the recovery round stay closed, since fewer than three wallets move in them. That is the privacy rule at work.

What came out, in `testnet-run.json`:

- The normal round paid 100 USDC of 100.
- In the shortage the three wallets held 250, 875 and 875 USDC and were paid 123.04, 430.66 and 430.66. That is 49.2% for each.
- After the lock came back wallet 1 was paid another 125.06, and has nothing left in the fund.
- 2,100 USDC went in, 1,209.44 was paid out and 875.23 is still there. The missing 15.31 is exit cost not credited yet. That is what
  `test_theBooksOfTheTestnetStoryBalance` expects, apart from a little interest. Amounts here are cut after two decimals.
- The fund held what it owed at all three closes. Wallet 3 asked to read a payout of wallet 2 and was refused.
- It used 39.6M gas in all, and 4.35M for the close of the shortage. 28 of the 35 transactions paid the low fee of 0.05 gwei.

The public endpoint forgets receipts after about 10,000 blocks. `keeper/src/receipts.ts` therefore asks every endpoint before it calls
a transaction missing.

## Evidence files

`evidence/index.json` lists them. Its form did not change. All are `ready`.

`testnet-run.json` keeps every earlier field. New ones:

| Field | Content |
|---|---|
| `unit` | "One millionth of a USDC." Amounts are decimal text |
| `rounds[]` | `name` (`normal`, `shortage`, `recovery`), `round` (counted from 1), `walletsThatMoved`, `closedAt`, `fundHeldEnough`, `totals` or `whyNoTotals`, `payouts` by wallet |
| `rounds[].held`, `.sameShare` | Only in the round with the run: what each wallet held before it asked for everything, without interest, and whether all were paid the same share of it. `validate.mjs` works the verdict out again and fails unless it is yes |
| `books` | `putIn`, `received`, `receivedInShortage`, `stillInFund`, `interestAtMost`, `difference`, `exitCostAtMost`, `balanced`, `positions` |
| `transactions[].from`, `.to` | Wallet and contract of each transaction |

`round` at the top is still the round with the run. `complete` is false while an amount or an answer could not be read.

`node evidence/validate.mjs` recalculates the books. With `--live` it looks up every receipt and checks its wallet, its contract, the
event of that step with the right holder and round, and each round against the fund.

## The keeper

New:

- An endpoint more than two minutes behind goes to the end of the list. After three failures in a row it chooses again.
- Finished rounds and locks are read once, so a look does not grow with the history.
- `--wait 8` lets a single run stay for a job that is due within eight minutes. The GitHub workflow uses it.
- `src/hosted.ts` looks at the fund from Vercel, and `/api/keeper` tells the proof page what it saw.
- It warns when its wallet sits on the council. It needs no rights, and anybody can send the same transactions from the fund page.

Status, from a keeper that runs with `--watch --health 8080`: `GET /health` answers 200, or 503 when something is wrong. Any website
may read it.

```json
{ "ok": true, "secondsSinceLastLook": 12, "round": 4, "walletsThisRound": 2, "jobsDue": 0, "nextJobInSeconds": 140, "roundsOfGasLeft": 9 }
```

`problem` holds the reason when `ok` is false. A value that is not known is left out. `GET /metrics` has counters for Prometheus.
The site reads `/api/keeper` instead, which says when the hosted keeper last looked and what was due. `/api/health` says the same to an
uptime monitor: 200, or 503 with `problem`.

Up to 30 minutes can pass between two looks of the hosted keeper, and a lock waits only 20. For locks, run `keeper/compose.yml` on a machine
that is always on, or press the button.

## What was checked

| | Result | Kind |
|---|---|---|
| Contracts | 97 passed. The random sequences now also end with everybody leaving in full once the locks are back | local test |
| Safeguards taken out | 40 of 40 noticed, 13 of them new. One was missed at first: nothing tested that a lock returns only once. `test_aLockComesBackOnce` does now | local test |
| Arithmetic as formulas, for every amount up to 3.4 billion USDC | 8 claims proved, and four wrong rules caught | local test |
| Keeper | 81 passed | local test |
| Website logic | 56 passed | local test |
| Live code and live tokens | 3 passed: the live fund runs this source, a deposit and a withdrawal with the live token, and closes within the live limits | fork test |
| All three rounds, 35 transactions, with every receipt checked | Passed, except for reading amounts, which a copy does not allow | fork test |
| The keeper carries a shortage to the end by itself, and two of them race for one round | Passed | local test |
| Cost of a close | 18.13M in total, 3.93M in a row, of 20M and 5M. Our tests still fail at 18.5M and 4.0M | local test |

The cost did not change, because the live code did not. Making a close cheaper needs a new deployment, and it fits the limits as it is.

## For the website

`web/src/proof/PublicRun.tsx` shows the three rounds, each wallet's share, the books and every receipt. It first checks the file against
the checksum in `index.json`, and that it is about this fund. An amount that could not be read is
called unreadable.

`node evidence/publish.mjs` refreshes `web/public/evidence`, which `generate.mjs` no longer touches. Run it after every
`generate.mjs`, or `validate.mjs --live` fails.

## Limits that remain

- The public run was played once. It shows no behaviour of independent people.
- One person holds all three council wallets, and all three wallets of the run.
- The keeper needs its own funded wallet and a place to run.
- Interest is play money, nothing is audited, and there is no mainnet version.
