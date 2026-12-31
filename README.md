<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/mark-light.svg" />
  <img src="brand/mark.svg" alt="The Parivault logo, a kingfisher" width="120" />
</picture>

# Parivault

**Private deposits. Fair settlement.**

A fund on BNB testnet that keeps the amount of every deposit and withdrawal encrypted with Zama FHE.<br />
When cash runs short, everyone in the round gets the same share of what they asked for, less the exit cost.

[Website](https://parivault.vercel.app) &nbsp; [Bank run challenge](https://parivault.vercel.app/#challenge) &nbsp; [Demo](https://parivault.vercel.app/#demo) &nbsp; [Live proof](https://parivault.vercel.app/#proof) &nbsp; [Judge guide](docs/JUDGE_GUIDE.md) &nbsp; [Security](SECURITY.md)

[![checks](https://github.com/anshxft/parivault/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/anshxft/parivault/actions/workflows/checks.yml)

</div>

<a href="https://parivault.vercel.app"><img src="docs/images/home.webp" alt="The home page: the words Private balances, Fair settlement, beside a glass kingfisher" width="100%" /></a>

> Testnet software with play money. Nobody outside the project has audited it. [What is not real yet](#what-is-not-real-yet)
> says the rest.

## In one minute

| | |
|---|---|
| **The problem** | In a public queue everyone sees who leaves. The first ones out get paid, so everybody has a reason to run. |
| **The idea** | Amounts are encrypted, and requests are collected in rounds. Nobody in a round can be faster than the others. |
| **The result** | The contract works out one share for the whole round, on numbers it never decrypts. |
| **See it** | [Play a bank run](https://parivault.vercel.app/#challenge) against three kinds of fund. No wallet needed. |
| **Check it** | The [proof page](https://parivault.vercel.app/#proof) asks BNB testnet, Sourcify and Zama while you watch. |

It is built for the Zama Developer Program, Season 6. The name joins *pari passu*, an equal share for everyone, and *vault*.

## A look around

| Live through a bank run | See who can read what |
|---|---|
| [![The bank run challenge](docs/images/challenge.webp)](https://parivault.vercel.app/#challenge) | [![The privacy page](docs/images/privacy.webp)](https://parivault.vercel.app/#privacy) |
| You make one decision, and three funds show what it costs. | The same round as you, the council and a stranger see it. |
| **Check the evidence** | **Stress a whole fund** |
| [![The proof page](docs/images/proof.webp)](https://parivault.vercel.app/#proof) | [![The lab](docs/images/lab.webp)](https://parivault.vercel.app/#lab) |
| Each answer is asked for while you look. | Many people over many rounds, in your browser. |

<img src="docs/images/phones.webp" alt="The home page, the challenge, the proof page and the live fund on a phone" width="100%" />

## The problem

Seeing others leave can accelerate a run. On 9 March 2023 Silicon Valley Bank
[lost over $40 billion in deposits](https://www.federalreserve.gov/publications/2023-April-SVB-Executive-Summary.htm) in
one day. In a public first-come, first-served queue, everyone can watch withdrawal requests arrive. Early requests can exhaust the cash.

Take a tokenized private credit fund, with invented numbers. It owes its investors 10 million USDC. It has 2.5 million in cash,
and 7.5 million is lent to companies that repay next month. Investors may ask for cash until Friday evening. This Friday they ask for 5 million.

- **In an open queue** the first 2.5 million of requests are paid in full, and the rest get nothing until the loans come back. Whoever
  watches the queue learns who needs money, and has a reason to ask first.
- **In Parivault** the requests are collected until Friday evening and stay encrypted. Everyone is paid about 49% of what they asked for,
  which is half less the exit cost. The rest stays theirs, and they can ask again when the borrowers have repaid.

This is a proposed use case. V3 models loans with time locks and uses test tokens. It cannot make a borrower repay
or guarantee liquidity. [See how a fund administrator could test it](docs/JUDGE_GUIDE.md#questions-we-expect).

## Why only FHE works

To pay equal shares, the fund has to add up everybody's requests and divide its cash by the total. A public contract alone can only do
that by showing the requests. A zero-knowledge proof needs somebody who knows all of them. A private server or a sealed machine has to be
trusted with them. With FHE the contract itself adds and divides while every request stays encrypted, and each person opens only their own result.

| | Open queue | Public equal shares | Parivault |
|---|---|---|---|
| **Who sees a request** | Everyone, at once | Everyone, before the round closes | Only the person who made it |
| **Being first** | Decides who is paid | Makes no difference within a round | Makes no difference within a round |
| **Amounts** | Public | Public | Encrypted, also the payout |
| **When cash is short** | Some get everything, others nothing | The same share for everyone in the round | The same share for everyone in the round |

Equal shares pay the same with or without encryption, so FHE does not pay anybody more. It takes away the view of who is leaving and with
how much. Addresses and times stay public. FHE has a cost as well: Zama's network holds the keys, and has to be trusted and online.

## How a round works

1. **Move.** Your browser encrypts two amounts, a deposit and a withdrawal, and sends both. A deposit, a withdrawal and a
   blank move look alike on chain.
2. **Close.** When the timer ends, anyone can close the round. The contract adds up the encrypted requests and works out
   one share for all of them, without decrypting any.
3. **Collect.** Each person is paid the same share of what they asked for. If cash was short, the rest stays in the fund
   as theirs. A short round directs part of the gross allocation to holders who stay. The exit cost is about 1.6% of gross
   when half can be filled and peaks at about 6.1% of gross. [Reconcile one payout](docs/ECONOMIC_MODEL.md#one-simulated-withdrawal).

At every close the contract also tests whether it holds what it owes, and anyone can read the yes or no.

```mermaid
flowchart LR
  you["You"] -- "encrypted move" --> fund["Parivault"]
  council["Council, 2 of 3"] -- "announces locks two rounds ahead" --> fund
  anyone["Anyone, or the keeper"] -- "closes rounds" --> fund
  fund -- "same share for everyone" --> you
  fund -- "yes or no: holds what it owes" --> world["Everyone"]
```

The [architecture](docs/ARCHITECTURE.md) has the full picture.

## Who can see what

| What | On the chain | Who can open it |
|---|---|---|
| Your deposit, request, position and payout | Encrypted | Only you |
| Whether you put money in, took it out or sent a blank | Encrypted | Only you |
| What a round asked for and was paid, in total | Encrypted until published | The council after the close, everyone after a delay. Reads zero if fewer than three wallets withdrew |
| The cash left when a round closed | Encrypted | Only the council. Reads zero if fewer than three wallets deposited |
| The cash there is now, and how much was locked | Encrypted | Nobody |
| Whether the fund holds what it owes | Yes or no | Everyone, for each closed round |
| Your address, and when you moved | Public | Everyone |

This is what each one may open directly. Some things can also be worked out: whoever withdraws learns the share that was paid, and in quiet
rounds the council can work out more than we intended. [Confidentiality](docs/CONFIDENTIALITY.md) has the exact rules, and
[the privacy page](https://parivault.vercel.app/#privacy) shows them for one round.

### Leaks we found in our own fund

Nobody reported these to us. We attacked our own contract, wrote each attack down as a test, and say below what became of it.

| What leaked | Now |
|---|---|
| Probing the deposit limit gave away somebody else's deposit, to the last cent | [Fixed](docs/THREAT_MODEL.md#found-and-fixed-the-deposit-limit-leaked-other-peoples-deposits) |
| Two blank moves opened the total of a person who left alone | [Fixed](docs/THREAT_MODEL.md#found-and-fixed-blank-moves-could-expose-a-lone-leaver) |
| Two readings of the cash left at a close can give the council one person's amount in a quiet round | **Open in the live contract.** It cannot be changed, so this needs [a new version](docs/MAINNET_READINESS.md#what-the-council-can-read) |

The [threat model](docs/THREAT_MODEL.md) has three more problems we found and fixed, and every [limit that remains](docs/THREAT_MODEL.md#known-limits).

## The council and the interest

**Two of three.** A council of three can put cash into a time lock, which stands for a slow asset. One member suggests an encrypted
amount and a second one has to agree. It can also read a closed round's totals. It cannot move, take or freeze anyone's money.

**Two rounds of notice.** A lock starts two rounds after its announcement, so everyone has at least one whole round to leave first.
It cannot take cash below a quarter of what the fund owes, and it lapses if nobody starts it in time.

**Simulated interest.** While something is locked, every position earns the same public rate, paid from play money put in beforehand.
The rate does not depend on how much is locked, because holders could then work that amount out from their own interest.

The reasons are in [Design](docs/DESIGN.md), and the exact rules in the [economic model](docs/ECONOMIC_MODEL.md).

## Live on BNB testnet

| | |
|---|---|
| Fund | [`0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83`](https://testnet.bscscan.com/address/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83) |
| Council | [`0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c`](https://testnet.bscscan.com/address/0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c) |
| Verified source | [Sourcify](https://repo.sourcify.dev/97/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83) |

This is version 3, built from the source here. Older versions are listed in [Deployment](docs/DEPLOYMENT.md).

**The public shortage of 25 December 2026.** Three test wallets of one person played a normal round, a shortage and a recovery on the
public testnet. In the shortage half of the cash was locked and all three asked for everything. Each was paid 49.2% of what it held.

| Step | Receipt |
|---|---|
| Three wallets deposit | [Wallet 1](https://testnet.bscscan.com/tx/0x62a8f12742e96a37324f63fb7611b4b34b75b1fef14b4d5b39119ba9edf4c90d), [wallet 2](https://testnet.bscscan.com/tx/0x0a3a341eb6e9bf74a9f18896507ee7eedcc84a33db405863e2c1d352dad177d3), [wallet 3](https://testnet.bscscan.com/tx/0xd6583c89f150e94c334ce35c18c720c70c964c2c059ee191c8c5f82b40945a50) |
| The council announces a lock, and it starts two rounds later | [Announced](https://testnet.bscscan.com/tx/0x371af03445eec36c489f777fe9875deb6d2a2fcfc3eddb5fb5c7e108963be570), [started](https://testnet.bscscan.com/tx/0x733e9228d6a75132a194d167cb58dba192b49c58f63c14eac26cb65d3770cb92) |
| All three ask for everything | [Wallet 1](https://testnet.bscscan.com/tx/0x05dca163d4bce8d5fc74fb2ca7283e49e13ac50e8c1d4aaa6453239abad9bc42), [wallet 2](https://testnet.bscscan.com/tx/0x0b5753393b6f9171a2319ad55290461adde95a79f4769c2f6c2acfef3da5b3ad), [wallet 3](https://testnet.bscscan.com/tx/0xc4c535aba6e5ca4d665f3f243692ffdc29845aa7f733af493eca029e0aaef8ab) |
| The round closes | [Closed](https://testnet.bscscan.com/tx/0xfc8613eca3bbde01ff25fb391a7612698ad8f2529ff12b760d1a086263117d45) |
| Each is paid the same share | [Wallet 1](https://testnet.bscscan.com/tx/0x80d7c506f6b2f3a4e29f0ca07721da1dcea5db0338a6937ebe49443ee10fb2d5), [wallet 2](https://testnet.bscscan.com/tx/0x435900a2685f074d02079a5eb4a1ae3177182f081a8383a15daf9e1a915fc368), [wallet 3](https://testnet.bscscan.com/tx/0xcf490c30cc1f0b53ed6e5a21dac45869c311c593e7360964f28440fa43dc18ad) |
| The lock comes back, and wallet 1 is paid the rest | [Returned](https://testnet.bscscan.com/tx/0x54f4d11d9c8ac85f56efa3771e5869bfd9b28927d4128d6f4af30547d4cb5b5e), [paid](https://testnet.bscscan.com/tx/0xefa6ad5800990c63c6b87133b1ee9b3375435c69a9936ac01454252c7b7e73e8) |

[The file](evidence/testnet-run.json) has all 35 transactions, and the [proof page](https://parivault.vercel.app/#proof) links every one.
Later a [keeper with no special rights](https://testnet.bscscan.com/tx/0x940b3cbb0bc7ff776da5da2f94ce696532c07864bfd02395a609ccdff8bc5bc0)
published the totals of round 1.

## What has been tested

These are the counts of the last recorded run. They come from [tests.json](evidence/tests.json),
[mutations.json](evidence/mutations.json), [proofs.json](evidence/proofs.json) and [browsers.json](evidence/browsers.json), which the test commands write.

| What | Result | What it is |
|---|---|---|
| **A shortage on BNB testnet** | 35 real transactions | [Every receipt](evidence/testnet-run.json), and [the round that was short](https://testnet.bscscan.com/tx/0xfc8613eca3bbde01ff25fb391a7612698ad8f2529ff12b760d1a086263117d45). One person played all three wallets |
| **A job done by the keeper** | 1 real transaction | [It published the totals of round 1](https://testnet.bscscan.com/tx/0x940b3cbb0bc7ff776da5da2f94ce696532c07864bfd02395a609ccdff8bc5bc0) from a wallet with no special rights, started by hand. [The record](evidence/keeper-run.json) |
| **Arithmetic of a round, proved** | 8 of 8 claims | For every amount up to 3.4 billion USDC no round pays out more than its cash, and equal requests get equal shares. [Proved on formulas we wrote from the code](docs/TESTING.md#the-arithmetic-is-proved), not on the encrypted code itself |
| Contract tests | 97 passed, 0 failed | Rules, attacks, random rounds against a second version of the rules |
| Keeper tests | 81 passed, 0 failed | The service that closes rounds |
| Website logic | 61 passed, 0 failed | Money, shares and the simulator |
| Website in browsers | 430 passed, 0 failed, 95 skipped | Chromium, Firefox, WebKit, and the screens of an Android phone and an iPhone |
| Safeguards taken out one at a time | 40 of 40 noticed | Each time one is removed, a test has to fail |

Skipped browser tests are ones that do not apply to that screen, or that read the live chain once on one browser instead of five
times. The browsers run on a computer: WebKit is not Safari on an iPhone, and no test here used a real phone.
[Testing](docs/TESTING.md) says how to repeat each check, and what the tests do not show.

The site is also checked with axe for accessibility, with a keyboard, at 320 pixels wide, and with reduced motion.

## Run it

Use Node 24 for the website. Contract tests also require [Foundry](https://getfoundry.sh).

The website:

```sh
cd web
npm ci
cp .env.example .env.local   # then fill in the values below
npm run dev
```

```sh
VITE_FUND_ADDRESS=0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83
VITE_FUND_BLOCK=150366644
```

Only `#fund` needs a wallet to transact. Run the contract commands separately from the repository root.

```sh
cd contracts
npm ci
forge soldeer install
forge test --no-match-path "test/fork/*"
```

Everything else you can run is in [Testing](docs/TESTING.md). The [keeper](docs/KEEPER.md) does the fund's routine work, and can be
hosted for free.

## How it is built

| Part | Made with |
|---|---|
| [`contracts`](contracts) | Solidity 0.8.27, Zama FHEVM, OpenZeppelin confidential contracts, Foundry |
| [`web`](web) | React 19, Vite, TypeScript, Tailwind, Three.js, GSAP, wagmi, Zama's React SDK |
| [`keeper`](keeper) | Node. It closes rounds and returns locks, and has no special rights. [How to host it](docs/KEEPER.md) |
| [`evidence`](evidence) | Test results and chain data as files, with a script that checks them |
| [`blender`](blender) | The glass bird, the vault and the films, as Python for Blender |

Amounts are ERC-7984 confidential USDC. Closing a round is the heaviest call. It takes 18.13M of the 20M units of encrypted work that
one transaction may use, for any number of people. That leaves little room for new features in it. All costs are in
[Benchmarks](docs/BENCHMARKS.md).

[`checks.yml`](.github/workflows/checks.yml) runs the tests, the linter and the builds on every push, and compares the compiled
creation bytecode with a pinned hash.

<details>
<summary>Render the pictures again</summary>

You need Blender 5.2 and ffmpeg. From `blender`:

```sh
blender -b -P hero.py -- out/hero 1 144 1 100
blender -b -P chapter.py -- out/wide wide 1 144 1 100
blender -b -P chapter.py -- out/tall tall 1 144 1 100
blender -b -P clips.py -- all out/clips 1 96 1 80
blender -b -P stills.py -- out/stills 100
blender -b -P export.py -- ../web/public/vault/door.glb
bash publish.sh hero wide tall clips stills
```

</details>

## Documents

| For | Read |
|---|---|
| A first look | [Judge guide](docs/JUDGE_GUIDE.md), [User guide](docs/USER_GUIDE.md) |
| How it works | [Architecture](docs/ARCHITECTURE.md), [Design](docs/DESIGN.md), [Economic model](docs/ECONOMIC_MODEL.md), [Fairness](docs/FAIRNESS.md) |
| Privacy and safety | [Confidentiality](docs/CONFIDENTIALITY.md), [Threat model](docs/THREAT_MODEL.md), [Safeguards](docs/SAFEGUARDS.md), [Report a problem](SECURITY.md) |
| Proof | [Testing](docs/TESTING.md), [Benchmarks](docs/BENCHMARKS.md), [Protocol report](docs/PROTOCOL_REPORT.md), [Evidence files](evidence) |
| Running it | [Keeper](docs/KEEPER.md), [Runbook](docs/RUNBOOK.md), [Deployment](docs/DEPLOYMENT.md) |
| Honest limits | [Limitations](docs/LIMITATIONS.md), [Mainnet readiness](docs/MAINNET_READINESS.md) |
| The submission | [HackQuest draft](docs/HACKQUEST.md), [Demo kit](docs/DEMO_KIT.md) |

## What is not real yet

- **Assets.** The slow assets are time locks. Nothing is invested.
- **Interest.** It is play money. Its reserve rule would be [too expensive with real money](docs/MAINNET_READINESS.md#the-interest-reserve).
- **Council.** The code asks for two of three, but one person holds all three wallets on testnet.
- **Live proof.** One person played all three wallets of the public run. It shows that the contract works, and not how strangers behave.
- **Audit.** Nobody outside the project has audited the contracts.

The full list is in [Limitations](docs/LIMITATIONS.md). How the parts fit is in [Architecture](docs/ARCHITECTURE.md), who is paid what
in the [economic model](docs/ECONOMIC_MODEL.md), and the way to real money in [Mainnet readiness](docs/MAINNET_READINESS.md).

## Licence

[MIT](LICENSE). The packages it uses keep their own licences, and the website lists them all at `/licences.txt`. Two are worth
knowing before you build on this. Zama's libraries are BSD-3-Clause-Clear, which grants no patent rights. GSAP is free under its own
[standard licence](https://gsap.com/standard-license), which is not an open-source one.
