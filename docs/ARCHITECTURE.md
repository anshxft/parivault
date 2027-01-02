# Architecture

What the parts are and how they talk to each other. Why they work this way is in [Design](DESIGN.md).

```mermaid
flowchart LR
  subgraph browser["Your browser"]
    site["Website"]
    kit["Zama SDK<br/>encrypts and decrypts"]
  end
  subgraph chain["BNB testnet"]
    fund["Parivault<br/>encrypted totals and positions"]
    council["Council<br/>2 of 3 members"]
    usdc["Private USDC<br/>ERC-7984"]
  end
  subgraph zama["Zama"]
    fhe["Coprocessor<br/>computes on ciphertexts"]
    kms["Key network<br/>decrypts only what is allowed"]
  end
  keeper["Keeper<br/>no special rights"]

  site --> kit
  kit -- "encrypted moves" --> fund
  council -- "announces locks" --> fund
  keeper -- "closes, starts, returns, publishes" --> fund
  fund <--> usdc
  fund -- "operations" --> fhe
  kms -- "your own amounts" --> kit
```

The council, the keeper and the website never hold a plain amount that belongs to somebody else. Each of them can stop, and
people can still close rounds and collect.

## A withdrawal, from click to money

```mermaid
sequenceDiagram
  actor You
  participant Browser
  participant Fund as Parivault
  participant Zama
  participant Anyone as Anyone or the keeper
  You->>Browser: 400 USDC
  Browser->>Browser: Encrypts a deposit of 0 and a withdrawal of 400
  Browser->>Fund: move(two encrypted amounts, proof)
  Fund->>Zama: Adds it to the encrypted total
  Note over Fund: The time of the round runs out. Nobody can join any more
  Anyone->>Fund: seal()
  Fund->>Zama: Works out one encrypted share and tests solvency
  You->>Fund: settle(you)
  Fund->>You: Private USDC, the same share as everyone
  You->>Browser: Show my amounts (one free signature)
  Browser->>Zama: Asks for your numbers only
  Zama-->>Browser: Your request and payout
```

## Reading the site

- The Challenge, Lab and Demo compute examples locally. Their positions and recovery outcomes belong to the scenario.
- Privacy combines a role simulation with a separate public access-list query. A handle identifies encrypted data.
- Proof combines network reads, Sourcify, the last note of the hosted keeper and static evidence. Each has its own clock. A recent
  workflow run does not certify settlement. Match the network and fund before following a receipt to the explorer.
- Fund reads wallet and holder data separately. A missing response leaves the position unknown. Only an authorized holder
  can request decryption of their own amounts through the SDK.

## Folders

| Folder | What is in it |
|---|---|
| `contracts/src` | `Parivault.sol` is the fund, `Council.sol` its manager, `EncryptedRatio.sol` the encrypted division |
| `contracts/test` | Unit, attack, model, invariant and story tests. `fork` needs an endpoint |
| `contracts/proofs` | Proves the arithmetic of a round for every amount |
| `contracts/review` | Slither's findings, each with our explanation |
| `contracts/mutations` | Takes out one safeguard at a time and checks that a test fails |
| `keeper` | Works out what is due from public data, tries it, then sends it. Also plays the shortage on testnet |
| `web/src/sim` | One simulator for the challenge and the lab. Its arithmetic is compared with the encrypted contract |
| `web/src/demo`, `challenge`, `lab`, `privacy`, `proof` | One folder per page. None of them needs a wallet |
| `web/src/fund` | Encryption, decryption and transactions of the live fund |
| `web/src/vault`, `crowd`, `landing`, `mosaic`, `motion` | The opening page, the crowd that is sealed as you scroll, and the vault door |
| `web/e2e` | Browser tests |
| `evidence` | Results as files, with a command that makes them and one that checks them |
| `blender` | Python that models and renders the vault, the card loops and the coin. No downloaded models or textures |

Pages are loaded when they are opened. The wallet and encryption code is only loaded on `#fund` and `#proof`.
