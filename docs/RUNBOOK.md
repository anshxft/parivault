# Runbook

What to do when something breaks. Nobody can pause the fund or move its money, so most of this is about noticing, telling people and
keeping the routine going.

## How to notice

| Look at | Well | Not well |
|---|---|---|
| `https://parivault.vercel.app/api/health` | 200 | 503 and the reason: no look for 45 minutes, the last look failed, or work has been due for over an hour |
| `/health` of a keeper you run yourself | 200 | 503 and the reason, see [Keeper](KEEPER.md#when-something-is-wrong) |
| The proof page | Every row is answered | The row that failed says so |
| The checks on GitHub | Green | An explanation is missing for a finding, a package has a known flaw, or a test fails |

No keeper with a wallet runs by itself for the live fund. So when a visitor leaves a round open and nobody closes it, the first address
turns to 503 after an hour. That is correct: somebody has to press the button. It also says 503 when the host has forgotten the last
look, until the next one within 30 minutes.

An uptime monitor that calls the first address every few minutes turns it into an alert. **None is connected yet.** That takes an
account with such a service, and the free ones are enough.

## After every release

Run this once the new version is live. It only reads, and takes a few seconds:

```sh
node evidence/canary.mjs --commit <the full commit>
```

It checks that the site was built from that commit, sends every security header, serves each file its first page names and the same
evidence as the repository, and that the keeper is well. When something is off it says what, and fails.

## The website is broken

1. In Vercel, open the project and use *Instant Rollback*. The free plan goes back to the version before the current one, and no further.
   The money is not affected.
2. Undo the change with `git revert` and push it. After a rollback Vercel stops putting new pushes live by itself, so promote the
   repaired one by hand. That also turns the automatic part back on.
3. Without the site, people can still use the verified contract directly on BscScan. Encrypting an amount needs Zama's library, but
   `settle`, `seal`, `startTranche`, `returnTranche` and `disclose` do not.

## An endpoint is down

The site and the keeper each know a second one and change over by themselves. If both are down, give the keeper others with
`--rpc <url>`, and change `PUBLIC_RPC` and `BACKUP_RPC` in `keeper/src/options.ts`.

## The keeper stopped

Nothing is lost. The fund page shows the same buttons to everybody.

1. `cd keeper && npm start` lists what is due and sends nothing.
2. Do it with `npm start -- --send --account <wallet name>`, or start the workflow *Keeper* on GitHub.
3. Do an announced lock first. It lapses four round lengths after the round of its announcement closed.

Two keepers can run side by side. Both may send the same job, and the slower one finds the work done and carries on.

## Zama does not answer

People cannot read their amounts, deposit or withdraw until it is back. Money stays where it is. Say so to holders, and do not start
new locks. Once it is back, look at the first round that closes: the proof page says whether the fund holds what it owes.

## A key is lost or stolen

| Key | What a thief can do | What to do |
|---|---|---|
| Keeper | Spend its test BNB | Make a new wallet and replace the two GitHub secrets |
| One council wallet, stolen | Suggest locks, and read totals that are open to the council | The others approve nothing they did not agree on. The members are fixed, so plan a new version |
| Two council wallets, stolen | Lock the cash that is free, after a whole round of notice. They cannot take any | Tell holders at once, so that they can leave in the round of notice. Plan a new version |
| Two council wallets, lost | Nothing | No new locks. Holders are not affected, and anyone can return a lock whose time is up |
| Vercel or GitHub account | Change the website, and so what people sign | Take the account back, roll back, tell people not to sign until it is checked |

## A bug in the contract

The contract cannot be stopped or changed. So:

1. Repeat it in a failing test, in private.
2. If money or privacy is at risk, tell holders to withdraw, and take the deposit form off the site.
3. Fix it, run every check in [Testing](TESTING.md), rehearse on a copy of the testnet, and deploy a new version beside the old one
   as in [Deployment](DEPLOYMENT.md). The old one keeps paying out.
4. Write in the [threat model](THREAT_MODEL.md) what was wrong and which versions have it.

## The fund says that it holds too little

`solvent` is false for a closed round. No closed round of the live fund had said so by 27 December 2026, and in the tests it never happens. Treat it as a bug in the contract.
The answer is public and comes from the chain, so check it on BscScan first, in case the website is wrong.

## What has been rehearsed

| | How |
|---|---|
| A keeper that dies, one that is stopped, two at once, an empty wallet, endpoints that are down | Tests in `keeper/test`. Two at once also runs on a local chain in `npm run rehearse` |
| A silent chain, Sourcify, keeper or Zama on the website | Browser tests in `web/e2e/outage.spec.ts` and `live.spec.ts` |
| A shortage and the recovery | On the [public testnet](../evidence/testnet-run.json) |
| Rollback, a lost key, a new version under pressure | Not rehearsed. These are plans |
