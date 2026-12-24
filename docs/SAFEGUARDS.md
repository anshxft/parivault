# Safeguards

Fifteen things a fund like this should have an answer to, and ours. "Fixed" means set when the contract is deployed. Nobody can change
it afterwards, the council included.

| Question | Answer | Test |
|---|---|---|
| 1. Can people predict locks? | Yes. After the announcement there is a whole round to leave before it can start | `test_aLastMinuteAnnouncementLeavesTimeToLeave` |
| 2. Is there a policy for them? | Yes, in code and fixed: notice, reserve, term | `CommitmentsTest` |
| 3. Is there a reserve? | A quarter of what is owed stays in cash when a lock starts | `test_locksLeaveTheReserve` |
| 4. How much can be locked? | What was cash at the last close, less the reserve | `test_nothingIsLockedBelowTheReserveAndNobodyLearnsIt` |
| 5. How can the policy change? | It cannot. That is stronger than a delay, and it means a new fund for a new policy | |
| 6. Who decides? | Two of three members, as a contract | `test_oneMemberCannotLockAlone` |
| 7. Can members profit? | A little, and not in secret: see "Known limits" in the threat model. Notice and reserve make it harder | `RunIncentivesTest` |
| 8. Is there a record? | Every suggestion, approval, start and return is a public event. Amounts are not | |
| 9. When can people leave? | In every round, always. Nothing can close the door | `test_nobodyJoinsARoundAfterItsTimeIsUp` |
| 10. When does a round close? | Its time ends on the second, and nobody can join after that. Anyone can close it from then on | `test_sealWaitsForEpochEnd` |
| 11. Who gets exit costs? | Whoever holds at the next close. They are part of the solvency test until then | `RunIncentivesTest` |
| 12. What if I collect late? | Your share is fixed at the close and waits for you. The part that was not paid earns nothing until you collect | `test_collectingOrderDoesNotMatter` |
| 13. Where do rounding errors go? | To the fund, at most two millionths of a USDC per payout | `testFuzz_fundNeverOwesMoreThanItHolds` |
| 14. How does locked money return? | Anyone can return it once its time is up | `test_unfilledPartIsRedeemableAfterTrancheReturns` |
| 15. What can be done in an emergency? | Nothing, on purpose. See [Mainnet readiness](MAINNET_READINESS.md) | |

## The gap between the end of a round and its close

A round has an end, and somebody has to close it after that. If people could still join in between, the last ones would have an
advantage: they could wait and see who else moved, then choose. So the contract refuses moves from the second the time is up. A round
nobody joined has nobody to be unfair to, and its clock starts again with the first move.
