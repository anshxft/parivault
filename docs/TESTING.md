# Testing

| What | Command | Needs |
|---|---|---|
| Contracts | `cd contracts && forge test --no-match-path "test/fork/*"` | Foundry, about 2 minutes |
| Safeguards taken out | `cd contracts && node mutations/run.mjs` | Foundry, some minutes |
| Against a copy of BNB testnet | `cd contracts && FORK=true forge test --match-path "test/fork/*"` | An endpoint |
| Website logic | `cd web && npm test` | |
| Website in browsers | `cd web && npm run build && npm run e2e` | `npx playwright install` once |
| Keeper | `cd keeper && npm test` | |
| A shortage on a local chain | `cd keeper && npm run rehearse` | Foundry, about a minute |
| A shortage on a copy of BNB testnet | `cd keeper && npm run rehearse:testnet` | Foundry and an endpoint, about 10 minutes |
| Is the evidence consistent? | `node evidence/validate.mjs` | |

Run `npm ci` in each folder first, and `forge soldeer install` in `contracts`. The counts of the last run are in
[tests.json](../evidence/tests.json).

## What each kind is for

- **Unit and attack tests.** One rule or one attack each. The leaks we found are replayed here.
- **A second version of the rules.** Random people and rounds, compared number by number. See [Fairness](FAIRNESS.md).
- **Invariants.** 720 random calls in random order, with the books checked after each. At the end everybody has to get out in full.
- **Ten stories.** The website's simulator writes them, and the encrypted contract has to agree.
- **Mutations.** 40 safeguards are removed one at a time. A test has to fail each time, or it was not testing anything.
- **Copy of testnet.** Real Zama contracts and limits, real encryption, nothing sent. Zama does not decrypt what exists only in a
  copy, so this says nothing about amounts.
- **Browsers.** Chromium, Firefox, WebKit and two phone sizes, against the finished build. Outside servers are cut off, so these also
  show what a visitor sees when an endpoint is down. Two tests read the live chain.

## What they do not show

WebKit in Playwright is not Safari on an iPhone, and the phone tests run on a computer. No test uses a real wallet extension: ours
stands in for one. And a test only finds what somebody thought of asking.
