# Parivault

A fund with encrypted withdrawals. Nobody can watch the exit, and nobody gains by reaching it first.

Built on Zama FHEVM and BNB Chain for the Zama Developer Program, Season 6. It runs on BNB testnet with play money and
has not been audited. The name joins *pari passu*, an equal share for everyone, and *vault*.

**[parivault.vercel.app](https://parivault.vercel.app)**. The [demo](https://parivault.vercel.app/#demo) needs no wallet.

## The problem

A run starts when people see others leaving. On 9 March 2023 Silicon Valley Bank
[lost over $40 billion in deposits](https://www.federalreserve.gov/publications/2023-April-SVB-Executive-Summary.htm) in
one day. On a public blockchain it is worse: every withdrawal request is visible the moment it is sent, and whoever is
first in the queue is paid first.

A fund that holds slow assets, such as loans or treasury bills, will sometimes have less cash than people ask for.
Parivault is about that day.

## How a round works

1. **Move.** Your browser encrypts two amounts, a deposit and a withdrawal, and sends both. A deposit, a withdrawal and a
   blank move look alike on chain.
2. **Close.** When the timer ends, anyone can close the round. The contract adds up the encrypted requests and works out
   one share for all of them, without decrypting any.
3. **Collect.** Each person is paid the same share of what they asked for. If cash was short, the rest stays in the fund
   as theirs. In a short round a part of each payout goes to the people who stay: 1.6% when half can be paid, and about
   6% when there is almost no cash.

At every close the contract also tests whether it holds what it owes, and anyone can read the yes or no.

## Who can see what

| | Your amounts | Which way you moved | Round totals |
|---|---|---|---|
| You | Yes | Yes | After they are published |
| The council | No | No | When the round closes |
| Everyone else | No | No | After a delay, and the council cannot stop it |

Totals show zero when fewer than three wallets withdrew, because a total could then be one person's amount. Your wallet
address and the time of your move are public. The [threat model](docs/THREAT_MODEL.md) lists the limits that remain and
two leaks we found in our own first version and fixed.

```mermaid
flowchart LR
  you["You"] -- "encrypted move" --> fund["Parivault"]
  council["Council, 2 of 3"] -- "locks cash for a fixed time" --> fund
  anyone["Anyone, or the keeper"] -- "closes rounds" --> fund
  fund -- "same share for everyone" --> you
  fund -- "yes or no: holds what it owes" --> world["Everyone"]
```

The [design](docs/DESIGN.md) has the full picture and the life of a round.

## Live on BNB testnet

| | |
|---|---|
| Fund | [`0xF2ea2179422ACbd8caa2E85739901b9363f2EccF`](https://testnet.bscscan.com/address/0xF2ea2179422ACbd8caa2E85739901b9363f2EccF) |
| Council | [`0x5F8990F5c9d47e78Bbf54f6C084708c0cc3100E8`](https://testnet.bscscan.com/address/0x5F8990F5c9d47e78Bbf54f6C084708c0cc3100E8) |
| Verified source | [Sourcify](https://repo.sourcify.dev/97/0xF2ea2179422ACbd8caa2E85739901b9363f2EccF) |
| Encrypted deposit, on the version before | [`0xe2c4eaf4…69914`](https://testnet.bscscan.com/tx/0xe2c4eaf4e6bb1690c4777923fdb89d6aa4a22e53dee35891699d586f68a69914) |
| First round closed, on the version before | [`0x7b8f0ed1…32f0b4`](https://testnet.bscscan.com/tx/0x7b8f0ed12242f1d78ca8014ecee3e30a97ecb2e7fd23b1a1c4fd7e027c32f0b4) |

Withdrawing, collecting and a short round pass in the tests below. They have not been run on the public testnet yet.

## Run it

You need Node 24 and [Foundry](https://getfoundry.sh).

The website:

```sh
cd web
npm ci
cp .env.example .env.local   # then fill in the values below
npm run dev
```

```sh
VITE_FUND_ADDRESS=0xF2ea2179422ACbd8caa2E85739901b9363f2EccF
VITE_FUND_BLOCK=150318763
```

`#demo` plays a shortage in the browser, with no wallet, and sends nothing anywhere. `#proof` lets anyone check the live
fund without a wallet: each closed round's solvency answer from Zama, and Sourcify's verdict on the code. `#fund` opens the live fund.

The contracts:

```sh
cd contracts
npm ci
forge soldeer install
forge test --no-match-path "test/fork/*"
```

With `FORK=true`, `forge test --match-path "test/fork/*"` runs the same contract against a copy of live BNB testnet. One of
those tests rebuilds the fund from this source and checks that the live address holds exactly the same code.

The keeper, which does the fund's routine work so that nobody has to press the buttons:

```sh
cd keeper
npm ci
npm start                                      # shows what is due on the live fund, sends nothing
npm start -- --send --account <wallet name>    # sends it, from a wallet made with `cast wallet import`
npm start -- --help
```

It returns matured locks, then closes a finished round, then opens old totals. It leaves empty rounds alone. A round with
fewer than three wallets waits up to an hour for company, because a total over one or two people says too much. This is
the keeper's manners, not a rule of the contract: anyone may still close a finished round.

`npm run rehearse` plays a whole shortage on a local chain and lets the keeper finish it. It needs Foundry and about a minute.

### Hosting the keeper

It needs a computer that is always on and has Docker. Nothing in it needs a paid service. Make a wallet for it that holds only a
little test BNB, and not one of the council's:

```sh
cast wallet import keeper --interactive
cd keeper
printf '%s' 'the password' > wallet-password.txt && chmod 600 wallet-password.txt
docker compose up -d --build
curl http://127.0.0.1:8080/health
```

`/health` answers 200 while the keeper is well. It answers 503, with the reason, when it has not managed a complete look at the
fund for three minutes, when a transaction failed, or when its wallet is out of test BNB. Point any uptime monitor at it. The
container restarts by itself, writes one JSON object per line to its log, and keeps trying when the endpoint is down. Password and
wallet file are mounted read-only and are not part of the image. The container runs as user 1000, which
has to be able to read both.

If no keeper runs, nothing is lost. The fund page shows **Close the round** to everyone as soon as the timer ends.

### A shortage with three wallets

A real shortage on the live fund, with three wallets:

```sh
npm run shortage -- --account <wallet name>           # lists the steps and the cost, sends nothing
npm run shortage -- --account <wallet name> --send    # plays it on BNB testnet
```

The wallet must be on the council, and needs about 0.003 test BNB. Two more wallets are worked out from its key. It pays
their fees, and the second one agrees to the lock. The command can be stopped and started again at any point. `npm run rehearse:testnet` plays the
same story on a private copy of BNB testnet, with amounts encrypted by Zama's real service. That takes about five minutes.

## How it is built

| Folder | What is in it |
|---|---|
| `contracts/src/Parivault.sol` | The fund: moves, closing, payouts, locks and disclosure |
| `contracts/src/Council.sol` | The three people who may lock cash, two at a time |
| `contracts/src/EncryptedRatio.sol` | Finds the shared payout ratio. FHEVM cannot divide by an encrypted number, so this does long division on encrypted numbers, one bit at a time |
| `contracts/test` | 62 local tests, including the attacks in the threat model and random rounds compared with a plain-number copy of the rules |
| `keeper` | Decides what is due from public data, tries each transaction before sending it, and signs with a password-protected wallet |
| `web/src/vault` | The vault door: a scroll-driven film of rendered frames on the opening page, and a live 3D door on the demo and fund pages that throws one bolt per wallet |
| `web/src/landing` | The opening page: tile mosaic, ring of moves, vault chapter, card stack, round wheel, attacks and questions |
| `web/src/mosaic` | The shapes, close-ups and fixed pattern of the opening mosaic |
| `web/src/motion` | One clock for smooth scroll (Lenis) and scrubbed scenes (GSAP), with a still version for reduced motion |
| `web/src/demo` | The shortage demo. Its arithmetic is tested against numbers produced for the contract |
| `web/src/fund` | Encryption, decryption and transactions |
| `blender` | Python that models and renders the vault, the card loops and the coin. No downloaded models or textures |

`.github/workflows/checks.yml` runs the tests, the linter and the builds, and checks that the source still builds the exact
code that is live.

Amounts are ERC-7984 confidential USDC. The contract uses OpenZeppelin's confidential contracts, and the website uses
Zama's React SDK.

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

- The slow assets are time locks. Nothing is invested. The interest is play money put in beforehand, at a rate sped up a hundred
  times (500% a year stands for 5%) so that it shows within an hour.
- The council needs two of three wallets, but on testnet one person holds all three. That tests the code. It does not spread the
  power.
- The keeper can be hosted with Docker, but nobody hosts it yet. Until then somebody has to run it or press the button to close a
  round.
- Nobody outside the project has audited the contracts.

## Licence

[MIT](LICENSE). The packages it uses keep their own licences, and the website lists them all at `/licences.txt`. Two are worth
knowing before you build on this. Zama's libraries are BSD-3-Clause-Clear, which grants no patent rights. GSAP is free under its own
[standard licence](https://gsap.com/standard-license), which is not an open-source one.
