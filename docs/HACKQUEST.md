# HackQuest submission draft

## Project name

Parivault V3

## One-line pitch

Parivault lets a fund divide scarce cash proportionally while keeping individual withdrawal requests encrypted on BNB Chain.

## Project description

Imagine a private credit fund where investors can ask for cash this Friday but borrowers repay next month.
A public queue rewards speed and shows the market who wants out. Parivault groups requests into rounds.
When cash runs short, each request gets the same fill rate. Investors keep the unfilled portion in the fund
and can request it again. A short round directs part of the gross allocation to holders who stay.

Try the Bank Run Challenge without a wallet. Compare the same decision in a queue, a public proportional fund
and Parivault. The two proportional funds pay alike. Zama FHE lets Parivault calculate the split without
publishing each request.

## Why only FHE works

Equal shares need the total of all requests, and the cash divided by it. A public contract alone can only do that by showing
the requests. A zero-knowledge proof needs somebody who knows all of them, and a private server has to be trusted with them.
With FHE the contract adds and divides while every request stays encrypted.

- **Open queue:** everyone sees each request, and being first decides who is paid.
- **Public equal shares:** the same share for everyone, but each request is public before the round closes.
- **Parivault:** the same share for everyone, and only you can open your request and your payout.

## Intended users and adoption

Our first target is a fund administrator who already processes periodic redemptions. We propose a test-token trial
alongside the administrator’s existing process. Compare the payout records using synthetic requests. Measure how
often holders can reconcile a payout and how long collection takes. No customer or partnership is implied.

## Technical implementation

The browser encrypts a deposit and a withdrawal in every move. Zama FHEVM accumulates encrypted demand and
computes a fixed-point fill ratio on BNB testnet. Closing a round requires no loop over investors.
The contract settles each holder separately in ERC-7984 confidential test tokens. It exposes a solvency flag
and limits disclosure of small groups. Wallet addresses and timing remain visible.

## Current status and next steps

V3 runs on BNB testnet. One operator used three test wallets for a normal round, a shortage and recovery.
The Proof page links all 35 transactions.
A keeper wallet with no special rights then published the totals of round 1. The operator disclosed their own test payouts. This was a controlled demonstration.
Time locks stand in for loans, interest is simulated and one operator controls all three council
wallets. Before real funds, we need independent operators, external review, reliable asset valuation and a plan
for service outages. The simulation cannot establish that privacy changes investor behavior.

We found three leaks in our own fund. Two are fixed. The third is open in the live contract: in a quiet round, a council
member can work out one person's amount from the cash left after two closes. A new version would remove it.

## Links

- [Website](https://parivault.vercel.app/)
- [Wallet-free challenge](https://parivault.vercel.app/#challenge)
- [Privacy and access checks](https://parivault.vercel.app/#privacy)
- [Deployment and evidence](https://parivault.vercel.app/#proof)
- [V3 fund on BNB testnet](https://testnet.bscscan.com/address/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83)
- [The round that was short, on BscScan](https://testnet.bscscan.com/tx/0xfc8613eca3bbde01ff25fb391a7612698ad8f2529ff12b760d1a086263117d45)
- [Source repository](https://github.com/anshxft/parivault)
