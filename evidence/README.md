# Evidence

Results as files, so that a claim can be checked without trusting a sentence. The site offers the same files for download.

```sh
node evidence/generate.mjs          # runs the tests, asks the chain and Sourcify, and writes the files
node evidence/validate.mjs          # checks them without running anything again
node evidence/publish.mjs           # copies them to the folder that the site serves
node evidence/validate.mjs --live   # also checks that copy, and every transaction and round against BNB testnet
```

`index.json` lists them. Each has a kind: `on-chain`, `fork test`, `local test` or `simulation`. A file that does not exist yet is
listed as `pending`. `contractSource` is a hash of the contracts. When it no longer fits, the evidence belongs to other code, and
validation fails.

Four files come from runs of their own:

| File | Made by |
|---|---|
| `mutations.json` | `cd contracts && node mutations/run.mjs ../evidence/mutations.json` |
| `proofs.json` | `cd contracts && python proofs/prove.py ../evidence/proofs.json`, after `pip install -r proofs/requirements.txt` |
| `browsers.json` | `cd web && npm run e2e`, then `generate.mjs` picks it up |
| `testnet-run.json` | `cd keeper && npm run shortage -- --account <name> --send --stay --recovery --low-fees --evidence ../evidence/testnet-run.json` |

`testnet-run.json` has one entry in `rounds` for each of three rounds, and `books` with everything put in against everything paid out
and still there. `validate.mjs` recalculates the books and, with `--live`, checks on the chain that each transaction came from the wallet and went
to the contract it names, and that the fund announced that very step in it.

`inputs/cost-v2.json` was measured once, on the commit it names.
