# Security

Parivault is testnet software with play money. Nobody outside the project has audited it, and there is no bounty.

## Report a problem

Please report privately first: on GitHub, open **Security**, then **Report a vulnerability**, or use
[this form](https://github.com/anshxft/parivault/security/advisories/new). Do not open a public issue for something that lets
somebody take money, read another person's amount or treat holders unequally.

Say what you did, what happened, and which version you looked at. A failing Foundry test is the best report. One person maintains
this, so there is no promised time for an answer.

## What counts

| In scope | Address or folder |
|---|---|
| The live fund, version 3 | `0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83` on BNB testnet |
| Its council | `0xd9D1259D5A570C7437C9CAb45535671D49A0BA2c` on BNB testnet |
| The source of both | `contracts/src` |
| The website and the keeper | `web`, `keeper` |

Versions 1 and 2 are retired. Zama's network, the cUSDC token and BNB Chain belong to others. Report those to them.

Test with your own wallets, or on a local chain: [Testing](docs/TESTING.md) says how. Please do not flood the live fund with moves.

## Known already

The [threat model](docs/THREAT_MODEL.md#known-limits) lists the limits we know of, with the tests that show them. A way to make one of
them worse is welcome.

## What happens to a report

We repeat it in a test that fails, fix it, and say in the threat model what was wrong. The contract cannot be paused or changed, so
a fix means a new version. [The runbook](docs/RUNBOOK.md#a-bug-in-the-contract) has the steps.
