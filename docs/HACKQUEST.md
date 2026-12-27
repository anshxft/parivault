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

## Links

- [Website](https://parivault.vercel.app/)
- [Wallet-free challenge](https://parivault.vercel.app/#challenge)
- [Privacy and access checks](https://parivault.vercel.app/#privacy)
- [Deployment and evidence](https://parivault.vercel.app/#proof)
- [V3 fund on BNB testnet](https://testnet.bscscan.com/address/0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83)
- [Source repository](https://github.com/anshxft/parivault)
