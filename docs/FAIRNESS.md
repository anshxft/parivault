# Fairness and accounting

What is true for every round, and how we know. "Tested" means that our tests would fail if it were false for the cases they try.
None of this is a mathematical proof.

| Claim | How the contract does it | Test |
|---|---|---|
| Everyone in a round is paid the same share | One encrypted ratio is fixed at the close and used for every payout | `test_runPaysEveryoneTheSameRatio` |
| The order of asking does not matter | Requests only add to a total. Nothing records who came first | `test_askingOrderDoesNotMatter` |
| The order of collecting does not matter | The ratio is fixed, and the cash was set aside at the close | `test_collectingOrderDoesNotMatter` |
| Payouts never exceed the cash | The ratio rounds down, and each payout rounds down again | `testFuzz_fundNeverOwesMoreThanItHolds`, `InvariantsTest` |
| Nobody is paid more than they asked for | The ratio is at most 1, and a request is trimmed to the position | `test_cannotRedeemMoreThanPosition` |
| What is not paid is kept for you | It returns to your position when you collect | `test_unfilledPartIsRedeemableAfterTrancheReturns` |
| Nobody collects twice | Collecting clears the request | `test_settleOnlyOnce` |
| Nobody can join late, when the outcome is easier to guess | A round takes no moves after its time, however late it is closed | `test_nobodyJoinsARoundAfterItsTimeIsUp` |
| Exit costs go to those who stay, and none vanish | They sit in a pot that is part of the solvency test until they are credited | `RunIncentivesTest`, `ModelTest` |
| The solvency answer cannot be flattered | Money set aside for interest is counted as spoken for | `test_yieldReserveDoesNotHideAShortfall` |

## Rounding

Every division rounds in favour of the fund. One payout can lose at most two millionths of a USDC, which stay in the fund. The books
therefore show that the fund holds a little more than it owes, never less.

## Two versions of the rules

The contract runs beside a second version of its rules, written separately in plain numbers. Random people deposit, withdraw and send
blank moves over several rounds with locks in between, and every balance, payout, published total and hidden running total has to
match. Ten stories, from a normal day to locks that never return, are replayed from a file that the website's simulator writes. So
the simulator and the encrypted contract agree to the last unit in those stories.

## What the chain says and what we say

- **On the chain:** the yes or no at each close, published totals, and which wallets moved. Anyone can check them without us.
- **Only you:** your own amounts. You can compare your payout with the published totals.
- **Our tests:** everything in the table above. You can run them, but they only cover what we thought of.
- **Simulated:** the challenge and the lab. Invented people.
- **Nobody yet:** an outside audit.
