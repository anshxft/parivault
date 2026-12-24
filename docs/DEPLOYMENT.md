# Deployment

## Versions on BNB testnet

A fund cannot be upgraded. Every change is a new contract at a new address, and people move by withdrawing from the old one.

| Version | Fund | What changed |
|---|---|---|
| Retired | `0xd3b3aE60298D35F65136689b1f3C28814B19FE0e` | The first. Has the two leaks in the [threat model](THREAT_MODEL.md) |
| 1 | `0xdE03727BeE1e94451dD5C4189350645292cbD4fa` | Both leaks closed. One manager, no interest |
| 2 | `0xF2ea2179422ACbd8caa2E85739901b9363f2EccF` | Council of three, interest, second slope of the exit cost |
| 3 | `0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83` | Locks are announced two rounds ahead and leave a reserve. No late joiners. A shorter chain in `seal` |

`deployment.json` in the evidence folder says whether the source here is the source of the live fund.

## Deploy a version

You need Foundry, Node 24 and a wallet with about 0.001 test BNB.

```powershell
cast wallet import breakwater --interactive   # once, with a wallet that holds only test BNB
cd contracts
.\deploy.ps1              # rehearsal, sends nothing
.\deploy.ps1 -Broadcast   # asks for the password again and deploys
```

The script refuses every chain but BNB testnet. It deploys the fund and its council, and puts in play money for the interest.

Then:

1. Verify both contracts on Sourcify. The settings that matter are in `foundry.toml`.
2. Put the new address and block into `keeper/src/options.ts`, `contracts/test/fork/LiveCode.t.sol` and the README, and the new
   bytecode hash into `.github/workflows/checks.yml`.
3. Set `VITE_FUND_ADDRESS` and `VITE_FUND_BLOCK` for the website. Do that before the new code goes live, because the site of version 3
   cannot read the locks of version 2.
4. Run `FORK=true forge test --match-path "test/fork/LiveCode.t.sol"`. It rebuilds the fund and compares it with the live code.
5. Play one whole story and keep the receipts:

   ```sh
   cd keeper
   npm run shortage -- --account breakwater --recovery --low-fees   # the steps and the cost
   npm run shortage -- --account breakwater --send --stay --recovery --low-fees --evidence ../evidence/testnet-run.json
   ```

   It plays a normal round, a shortage and a recovery. It needs about 0.0028 test BNB, or 0.0045 if the low fee does not get through.
   It takes up to two hours with the waiting, and can be stopped and started again.
   Do not stop it between "announces the lock" and "starts the lock". The lock lapses after 20 minutes, and a new one costs two more
   closed rounds.
6. `node evidence/generate.mjs`, then `node evidence/publish.mjs` for the copy on the website, then
   `node evidence/validate.mjs --live`.

## Going back

The website is static. To go back, set the two variables to the old address and deploy the old commit again. The old fund keeps
working, whatever the website shows.

## The website

Vercel builds the `web` folder from `main`. Any static host works if it sends the headers in `web/vercel.json`, which browsers need
for encryption with several threads.
