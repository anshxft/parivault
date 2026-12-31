# Testing

| What | Command | Needs |
|---|---|---|
| Contracts | `cd contracts && forge test --no-match-path "test/fork/*"` | Foundry, about 2 minutes |
| Safeguards taken out | `cd contracts && node mutations/run.mjs` | Foundry, some minutes |
| Proofs of the arithmetic | `cd contracts && python proofs/prove.py` | Python and `pip install -r proofs/requirements.txt`, under a minute |
| Slither, against the findings we have explained | `cd contracts && python review/slither.py` | Python and `pip install slither-analyzer==0.11.6` |
| Against a copy of BNB testnet | `cd contracts && FORK=true forge test --match-path "test/fork/*"` | An endpoint |
| Website logic | `cd web && npm test` | |
| Website in browsers | `cd web && npm run build && npm run e2e` | `npx playwright install` once |
| Keeper | `cd keeper && npm test` | |
| A shortage on a local chain | `cd keeper && npm run rehearse` | Foundry, about a minute |
| A shortage on a copy of BNB testnet | `cd keeper && npm run rehearse:testnet` | Foundry and an endpoint, about 10 minutes |
| Is the evidence consistent? | `node evidence/validate.mjs` | |

Run `npm ci` in each folder first, and `forge soldeer install` in `contracts`. The counts of the last run are in
[tests.json](../evidence/tests.json).

## The arithmetic is proved

A test tries some amounts. For the arithmetic of a round we also have a proof with Z3, for **every** amount up to 3.4 billion USDC, at every one of
the 4,097 fill ratios and 4,097 credit rates. These are the eight claims:

1. The encrypted division gives the exact share, rounded down, and nothing in it overflows.
2. The payout share and the exit cost add up to the share that is filled. The cost is at most 6.25% of it.
3. A round never pays out more than the cash it had.
4. However many people ask, their payouts add up to no more than the round set aside.
5. Payouts and returned requests add up to no more than was asked for, less the exit cost.
6. Besides the exit cost, rounding costs one person less than two millionths of a USDC in a round.
7. Two people who ask in one round get the same share.
8. Credits never use more than the exit costs collected, over any number of rounds.

To see that the proof can fail, we give it four wrong rules, such as rounding up. It has to reject each of them, and does.

**What it is not.** It works on formulas that we wrote by hand from the code, and stops when the matching lines of the contract change. It does not
prove the contract itself, nor the permissions, the encryption, the token or the clock. The result is in [proofs.json](../evidence/proofs.json), and
`python proofs/prove.py` in `contracts` repeats it in under a minute.

## What each kind is for

- **Unit and attack tests.** One rule or one attack each. The leaks we found are replayed here.
- **A second version of the rules.** Random people and rounds, compared number by number. See [Fairness](FAIRNESS.md).
- **Invariants.** 720 random calls in random order, with the books checked after each. At the end everybody has to get out in full.
- **Ten stories.** The website's simulator writes them, and the encrypted contract has to agree.
- **Mutations.** 40 safeguards are removed one at a time. A test has to fail each time, or it was not testing anything.
- **Proofs.** Tests try some amounts. Z3 shows for all of them, at every fill ratio and credit rate, that the encrypted division is
  exact, that a round never pays out more than its cash, that all payouts together stay within what was set aside, and that equal
  requests get equal shares. It works on formulas that we wrote from the code, and stops when the matching lines of the contract
  change. It takes for granted that no total passes 3.4 billion USDC and that single amounts add up to the totals, which the
  invariant tests check. It does not cover permissions, the encryption, the token or the clock. Four wrong rules are put in on purpose, and it has to catch each.
- **Scanners.** On every push GitHub runs Slither, CodeQL, a search of the whole history for keys, and a check of the packages for known
  flaws. Slither fails on any finding without an explanation in `contracts/review/reviewed.json`.
- **Copy of testnet.** Real Zama contracts and limits, real encryption, nothing sent. Zama does not decrypt what exists only in a
  copy, so this says nothing about amounts.
- **Browsers.** Chromium, Firefox, WebKit and two phone sizes, against the finished build. Outside servers are cut off, so these also
  show what a visitor sees when an endpoint is down. Two tests read the live chain.

## What they do not show

WebKit in Playwright is not Safari on an iPhone, and the phone tests run on a computer. No test uses a real wallet extension: ours
stands in for one. And a test only finds what somebody thought of asking.

## Reproduce browser coverage

From the repository root, use Node 24. Configure the public V3 address and deployment block as in the [README](../README.md#run-it)
before building. The preview server uses port 5193.

```sh
cd web
npm ci
npx playwright install
npm run lint
npm test
npm run build
npm run e2e
```

The [live suite](../web/e2e/live.spec.ts) checks the chain and Sourcify, the access list, that the fund and the
proof page give a published round the same totals, that the page gives up on a silent Zama and can ask again, what a connected wallet is told, and that both pages fit with real answers. By default it runs only on
desktop Chromium to limit requests to third parties. The same seven checks across Firefox, WebKit, Android and iPhone
account for 28 skips. To explicitly exercise those reads across the matrix, run this from `web`:

```sh
FULL_LIVE_MATRIX=1 npm run e2e -- live.spec.ts
```

A failed endpoint check remains a failed check. Save the JSON report from `web/test-results/results.json` before running
another suite. Keep frontend captures separate from the shared evidence snapshot. The remaining tests block outside requests,
including simulated wallet rejection, network switching and endpoint failure cases. A browser profile cannot establish real
hardware-wallet support or native phone performance.

`web/e2e/access.spec.ts` runs axe on all seven pages. It finds faults in the markup, not everything that makes a page hard to use.

`web/e2e/journeys.spec.ts` follows a visitor: the menu, a reload, back and forward, the phone menu, the home comparison, the demo,
10,000 people in the lab, every role on the privacy page and a service that fails. It also opens each page at twelve screen
sizes, from 320 to 1920 px wide. The sizes run in desktop Chromium only, which accounts for 28 skips. Tests for touch screens
are skipped on desktop.

`web/e2e/writing.spec.ts` checks that words are written when they come into view and end as plain text, that they are there at once with
less motion, and that the lower cards of a phone can be swiped and reached by their dots.

`web/e2e/outage.spec.ts` takes away the chain, Sourcify and the keeper in turn on the proof page, then the whole connection, and goes quickly from page
to page while nothing answers. Each check has to fail on its own, with its own words. A Zama that never answers is in the live suite,
because the page needs a real round to ask about. `web/test/tour.test.ts` holds the figures of a
40,000 USDC request in the challenge, which must add up to the last decimal, and the states on the privacy page. It also adds up the recorded shortage from `evidence/testnet-run.json`: payouts, totals and interest.

### Frontend captures and profiling

Run `npm run preview -- --port 5177 --strictPort` after building. In a second terminal in `web`, run
`node scripts/review.mjs` and `node scripts/profile.mjs`. Both use Playwright Chromium and block outside servers.
The first saves seven routes at four widths, with reduced motion and the first simulated decision already made.
The second scrolls the animated vault with normal motion and samples frame gaps. Its narrow run adds 150 ms of latency
and limits downloads to 200,000 bytes per second. Run it separately from the test matrix for comparable timings.
The ignored `web/qa-local/` folder keeps these captures away from the published evidence. The script byte counts are
decoded sizes at the time of sampling. Browser heap counters are estimates and exclude GPU memory.

For separate review reports, give each test run a distinct port, for example
`PARIVAULT_TEST_PORT=5194 npm run e2e`. This writes to `web/qa-local/run-5194/`. Without the variable the original
port 5193 and `web/test-results/` still apply. Stop any other preview first. Keep the build unchanged during a run.
