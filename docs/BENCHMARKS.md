# Benchmarks

The files behind this page are [benchmarks.json](../evidence/benchmarks.json) and, for the version before,
[cost-v2.json](../evidence/inputs/cost-v2.json). `node evidence/generate.mjs` measures again.

## Encrypted work

FHEVM counts the encrypted work of a transaction in units. BNB testnet allows 20 million in total and 5 million in sequence. We read
both limits from the chain. A transaction over either one fails, and if closing a round failed, nobody could be paid.

| Call | Total before | Total now | In sequence before | In sequence now |
|---|---|---|---|---|
| Close a round, `seal` | 18.09M | 18.13M | 4.71M | **3.93M** |
| Move, `move` | 8.60M | 8.60M | 2.97M | 2.97M |
| Move and collect at once | 7.61M | 7.61M | 2.83M | 2.83M |
| Collect, `settle` | 4.70M | 4.70M | 2.21M | 2.21M |

Measured on Zama's local test stack with interest running, which is the expensive case. `test_hcuStaysInsideProtocolLimits` fails
above 18.5M or 4.0M, so a change that brings a call closer to the limit cannot go unnoticed.

### Where the difference comes from

`seal` divides by an encrypted number, and its twelve bits were found one after the other. Four of them are now found in pairs: three
candidates are compared at the same time and the right one is picked. That is more work in total and a shorter chain. More pairs
would shorten it further, but go past 19 million in total. Interest due at the close now counts from the next round, which takes it
off the longest chain too.

### Does it grow?

No. Closing works on running totals and never loops over people. Three withdrawals and three thousand cost the same.

## Gas

Measured on a private copy of BNB testnet with amounts encrypted by Zama's real service. Not yet on the public network.

| Call | Gas |
|---|---|
| Move | 1.4M to 2.3M |
| Close a round | 4.2M |
| Collect | 0.9M |
| Suggest a lock | 0.42M |
| Announce it | 0.16M |
| Start it | 0.36M |
| Return it | 0.13M |
| Publish totals | 0.12M |

At the 0.1 gwei BNB testnet asks for, closing a round costs about 0.0004 test BNB.

## The website on a slow phone

A computer pretending to be a slow phone: processor slowed four times, 1.6 Mbit/s, middle of three runs. The time until the largest piece
of text is on screen, from [site-speed.json](../evidence/inputs/site-speed.json):

| Page | Before | Now |
|---|---|---|
| Opening page | 2.18 s | 2.34 s |
| Demo | 5.59 s | 5.66 s |
| Proof | 9.82 s | 4.16 s |
| Challenge | New | 5.63 s |
| Lab | New | 5.31 s |
| Privacy | New | 7.4 s |

The proof page used to wait for the wallet library before it showed a word. The other two did not get faster, and pages other than the
opening one are still slow on such a phone. Without the slowed processor the demo shows its text after 1.8 seconds.
Nothing jumps while a page loads: layout shift is 0.01 or less on every page.
