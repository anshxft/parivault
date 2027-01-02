# Working on Parivault

Rules for any agent or person changing this repository. The project is finished enough to be live. Improve what is here and do not
start over.

Parivault is a fund with encrypted withdrawals on Zama FHEVM and BNB testnet. Read [README](README.md), then
[Architecture](docs/ARCHITECTURE.md) and [Design](docs/DESIGN.md) before the first change.

## Never without the owner's clear yes

- **Change `contracts/src`, or the compiler settings and dependencies in `contracts`.** The code there is the exact code that is live
  and verified. CI compares its bytecode and fails on any difference. If you find a bug, report it with a failing test.
- **Send a transaction, deploy, or use a wallet.** That includes `deploy.ps1 -Broadcast` and `npm run shortage` with `--send`.
- **Change the live addresses, the Vercel settings, or `.github/workflows`.**
- **Post, submit or publish anything.** No mainnet, no real money, nothing that costs money now or later.

Never ask for, read, print or commit a password, private key or keystore. Never commit `.env*`, `drafts/`, a personal name, an email
address or a path from somebody's computer.

## Going live

The owner wants finished work live without another question. Commit to `main` and push it. Every push goes live at
parivault.vercel.app within minutes, and the repository is public, so push only when the checks below pass. Two agents work here, so
always run `git pull --rebase` right before the push. If both changed the same lines, keep what each of them was for. Never force push.

## Keep as it is

- The name, the colours in `web/src/index.css`, the Host Grotesk and DM Mono typefaces, the vault door, the crowd in
  `web/src/crowd` and the other scroll scenes. The look since January 2027 is warm white, pale sky blue, graphite and bronze. Sky
  is the only blue, buttons are graphite, and bronze is the one accent. The vault is graphite and aluminium. Do not bring back cobalt or pink.
  The home page opens with the logo in glass, and not with the vault. Do not bring back the green colours, the old door
  with a wheel or the old logo, an equals sign.
- The logo is a kingfisher: a black head with light on its back, and a bronze breast. It has one outline, in
  `web/src/ui/Mark.tsx`, `brand/mark.svg` and `blender/bird.py`. Change all three together, or none.
- The page addresses: `#demo`, `#challenge`, `#lab`, `#privacy`, `#proof`, `#fund`, and the section ids on the home page.
- What each role can see. No feature may reveal an amount, a direction, the live cash or a total over fewer than three wallets, in
  the interface, in a log or in a public file.

- Words, frames and numbers that come into view are written in bronze and dry as ink, on phones too: `web/src/motion/Written.tsx`,
  `Drawn.tsx` and `Rolling.tsx`. On a phone the steps of a round and the security cards are swiped sideways: `web/src/ui/Swipe.tsx`.

## Only claim what is proven

- Never invent a transaction, a test result, a number, an audit, a user or a partner.
- Say which kind of proof it is: simulation, local test, test on a copy of testnet, or a real transaction on testnet.
- `evidence/*.json` and `web/public/evidence` are written by `evidence/generate.mjs` and `evidence/publish.mjs`. Never edit them by hand.
- Still true today: the interest is play money, one person holds all three council wallets, nobody outside has audited it, and one
  person played all three wallets of the public testnet run. Do not write around these.

## Writing

Plain English in short sentences and sentence case. No marketing words, no em dashes, no small labels above headings. Say who does
what. Change an existing section before adding a new one. When behaviour changes, the docs that describe it change in the same commit.

## Code

- Small, focused changes in the style of the file around them. Reuse `web/src/ui` and the colours that exist.
- Show money with `money()` and shares with `share()` from `web/src/lib/money.ts`, and put the exact figure beside it or in
  `web/src/ui/Exact.tsx`. Do not round by hand. The total `paid` of a closed round is called **net allocation**.
- Never put `<output>` inside a `<label>` with a slider. The label would name the output, and the slider would have no name.
- No new dependency when the existing ones can do it. Ask first if one is really needed, and check that its licence allows it.
- On the website, everything works with a keyboard, at 360 px width and with reduced motion. Animate only `transform` and `opacity`.
- Fix a bug by writing the failing test first. Never delete, skip or loosen a test to make it pass.
- These have to agree with each other, so do not change one alone: the arithmetic in `web/src/demo/round.ts` and `web/src/sim`, the
  test vectors that `npm run vectors` writes from it, and the contract. `web/src/fund/abi.ts` is written by `npm run abi`.

## How to work

1. Work on `main`. Run `git pull --rebase` before the first change.
2. If `git status` shows changes you did not make, stop and ask. Somebody else may be working here. Never discard, stash or overwrite
   them, never force push, and never rewrite commits that are already there.
3. Say in a few lines what you will change and which files, then do it.
4. Run the checks below and commit. Commit messages look like `fix: the round clock stops at zero`.
5. Run `git pull --rebase`, push to `main`, wait a minute and look at the live page.

## Checks

Run `npm ci` once in `web`, `keeper` and `contracts`, and `forge soldeer install` in `contracts`. You need Node 24 and Foundry 1.8.5.

| You changed | Run |
|---|---|
| `web` | `cd web`, then `npm run lint`, `npm test`, `npm run build`, `npm run e2e`. Look at the page yourself, wide and at phone size |
| `keeper` | `cd keeper`, then `npm run check`, `npm test`, `npm run rehearse` |
| `contracts/test` | `cd contracts`, then `forge test --no-match-path "test/fork/*"` |
| Anything | `node evidence/validate.mjs` |

`npm run e2e` tests the finished build, so build first. It needs `npx playwright install` once, and only one copy of the site can be
served at a time. The rest is in [Testing](docs/TESTING.md).

## When you finish

Report in this order: what changed and why, which files, each check you ran with its result, what you did not check, and what you
noticed but left alone. If a check failed, say so and show the output.
