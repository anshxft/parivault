# Parivault

Parivault V3 is a testnet fund with encrypted withdrawals. When cash runs short, each request in a round receives the same
proportion. Batching removes the race within that round. Zama FHE lets the fund compute the split without publishing individual
requests.

| | |
|---|---|
| **Website** | [parivault.vercel.app](https://parivault.vercel.app) |
| **Try it without a wallet** | [Bank run challenge](https://parivault.vercel.app/#challenge), [lab](https://parivault.vercel.app/#lab), [demo](https://parivault.vercel.app/#demo) |
| **Check it** | [What the chain says right now](https://parivault.vercel.app/#proof), [who can see what](https://parivault.vercel.app/#privacy), [evidence files](evidence) |
| **Fund on BNB testnet** | [`0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83`](https://testnet.bscscan.com/address/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83), [verified source](https://repo.sourcify.dev/97/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83) |
| [User guide](docs/USER_GUIDE.md) | Walk through the simulation, inspect permissions and read the live status |
| [Demo and submission kit](docs/DEMO_KIT.md) | Three-minute recording script, checklist and draft copy |
| [Judge guide](docs/JUDGE_GUIDE.md) | 60 seconds, or three minutes for engineers |

Built on Zama FHEVM and BNB Chain for the Zama Developer Program, Season 6. It runs on testnet with play money and has not been
audited. The name joins *pari passu*, an equal share for everyone, and *vault*.

## The problem

Seeing others leave can accelerate a run. On 9 March 2023 Silicon Valley Bank
[lost over $40 billion in deposits](https://www.federalreserve.gov/publications/2023-April-SVB-Executive-Summary.htm) in
one day. In a public first-come, first-served queue, everyone can watch withdrawal requests arrive. Early requests can exhaust the cash.

A fund that holds slow assets, such as loans or treasury bills, will sometimes have less cash than people ask for.
Parivault is about that day.

## How a round works

1. **Move.** Your browser encrypts two amounts, a deposit and a withdrawal, and sends both. A deposit, a withdrawal and a
   blank move look alike on chain.
2. **Close.** When the timer ends, anyone can close the round. The contract adds up the encrypted requests and works out
   one share for all of them, without decrypting any.
3. **Collect.** Each person is paid the same share of what they asked for. If cash was short, the rest stays in the fund
   as theirs. A short round directs part of the gross allocation to holders who stay. The exit cost is about 1.6% of gross
   when half can be filled and peaks at about 6.1% of gross. [Reconcile one payout](docs/ECONOMIC_MODEL.md#one-simulated-withdrawal).

At every close the contract also tests whether it holds what it owes, and anyone can read the yes or no.

## The council and the interest

**Two of three.** A council of three can put cash into a time lock, which stands for a slow asset. One member suggests an encrypted
amount and a second one has to agree. It can also read a closed round's totals. It cannot move, take or freeze anyone's money.

**Two rounds of notice.** A lock starts two rounds after its announcement, so everyone has at least one whole round to leave first.
It cannot take cash below a quarter of what the fund owes, and it lapses if nobody starts it in time.

**Simulated interest.** While something is locked, every position earns the same public rate, paid from play money put in beforehand.
The rate does not depend on how much is locked, because holders could then work that amount out from their own interest.

The reasons are in [Design](docs/DESIGN.md), and the exact rules in the [economic model](docs/ECONOMIC_MODEL.md).

## Who can see what

| | Your amounts | Which way you moved | Round totals |
|---|---|---|---|
| You | Yes | Yes | After they are published |
| The council | No | No | After close and a council access grant |
| Everyone else | No | No | After eligible public disclosure |

The table describes direct access. Requested and paid totals are masked below three withdrawing wallets. Closing liquidity has
a separate threshold of three depositing wallets. Public disclosure requires at least three moves, the delay and a disclosure call.
Addresses and timing are public. A holder may infer the payout rate from their own settlement. The [threat model](docs/THREAT_MODEL.md) lists the limits that remain and
five problems we found in our own fund and fixed, two of them leaks.

```mermaid
flowchart LR
  you["You"] -- "encrypted move" --> fund["Parivault"]
  council["Council, 2 of 3"] -- "announces locks two rounds ahead" --> fund
  anyone["Anyone, or the keeper"] -- "closes rounds" --> fund
  fund -- "same share for everyone" --> you
  fund -- "yes or no: holds what it owes" --> world["Everyone"]
```

The [architecture](docs/ARCHITECTURE.md) has the full picture.

## Live on BNB testnet

| | |
|---|---|
| Fund | [`0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83`](https://testnet.bscscan.com/address/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83) |
| Council | [`0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c`](https://testnet.bscscan.com/address/0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c) |
| Verified source | [Sourcify](https://repo.sourcify.dev/97/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83) |
| Encrypted deposit, on an older version | [`0xe2c4eaf4…69914`](https://testnet.bscscan.com/tx/0xe2c4eaf4e6bb1690c4777923fdb89d6aa4a22e53dee35891699d586f68a69914) |
| First round closed, on an older version | [`0x7b8f0ed1…32f0b4`](https://testnet.bscscan.com/tx/0x7b8f0ed12242f1d78ca8014ecee3e30a97ecb2e7fd23b1a1c4fd7e027c32f0b4) |

This is version 3, built from the source here. Older versions are listed in [Deployment](docs/DEPLOYMENT.md). For evidence of a public shortage,
check the [evidence index](evidence/index.json) for `testnet-run.json` and verify the receipts against the V3 address above.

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

## Documents

| | |
|---|---|
| [User guide](docs/USER_GUIDE.md) | Walk through the simulation, inspect permissions and read the live status |
| [Demo and submission kit](docs/DEMO_KIT.md) | Three-minute recording script, checklist and draft copy |
| [Judge guide](docs/JUDGE_GUIDE.md) | The short way through, and the questions we expect |
| [Architecture](docs/ARCHITECTURE.md), [Design](docs/DESIGN.md) | The parts, and why they are built this way |
| [Economic model](docs/ECONOMIC_MODEL.md), [Fairness](docs/FAIRNESS.md) | Who is paid what, and how we know |
| [Confidentiality](docs/CONFIDENTIALITY.md), [Threat model](docs/THREAT_MODEL.md) | Who can read what, what we found and fixed, and the limits that remain |
| [Safeguards](docs/SAFEGUARDS.md) | Fifteen questions about locks, rounds and power |
| [Benchmarks](docs/BENCHMARKS.md), [Testing](docs/TESTING.md) | Encrypted work before and after, and how to repeat every check |
| [Keeper](docs/KEEPER.md), [Deployment](docs/DEPLOYMENT.md), [Protocol report](docs/PROTOCOL_REPORT.md) | Running it, and what has run so far |
| [Limitations](docs/LIMITATIONS.md), [Mainnet readiness](docs/MAINNET_READINESS.md) | What we would not claim |

## How it is built

The folders are described in [Architecture](docs/ARCHITECTURE.md).

`.github/workflows/checks.yml` runs the tests, the linter and the builds, and checks the compiled creation bytecode against a pinned hash.
Evidence validation checks the repository snapshot. The Proof page queries Sourcify separately.

Amounts are ERC-7984 confidential USDC. The contract uses OpenZeppelin's confidential contracts, and the website uses
Zama's React SDK.

Closing a round is the heaviest call. It takes 18.13M of the 20M units of encrypted work that one transaction may use, for any number
of people. That leaves little room for new features in it. All costs are in [Benchmarks](docs/BENCHMARKS.md).

To render the pictures again you need Blender 5.2 and ffmpeg. From `blender`:

```sh
blender -b -P chapter.py -- out/wide wide 1 144 1 100
blender -b -P chapter.py -- out/tall tall 1 144 2 100
blender -b -P clips.py -- all out/clips 1 96 1 80
blender -b -P stills.py -- out/stills 100
blender -b -P export.py -- ../web/public/vault/door.glb
bash publish.sh wide tall clips stills
```

## What is not real yet

- **Assets.** The slow assets are time locks. Nothing is invested.
- **Interest.** It is play money. Its reserve rule would be [too expensive with real money](docs/MAINNET_READINESS.md#the-interest-reserve).
- **Council.** The code asks for two of three, but one person holds all three wallets on testnet.
- **Live proof.** The fork rehearsal is separate from public receipts. A pending evidence file leaves public recovery unverified.
- **Audit.** Nobody outside the project has audited the contracts.

The full list is in [Limitations](docs/LIMITATIONS.md). How the parts fit is in [Architecture](docs/ARCHITECTURE.md), who is paid what
in the [economic model](docs/ECONOMIC_MODEL.md), and the way to real money in [Mainnet readiness](docs/MAINNET_READINESS.md).

## Licence

[MIT](LICENSE). The packages it uses keep their own licences, and the website lists them all at `/licences.txt`. Two are worth
knowing before you build on this. Zama's libraries are BSD-3-Clause-Clear, which grants no patent rights. GSAP is free under its own
[standard licence](https://gsap.com/standard-license), which is not an open-source one.
