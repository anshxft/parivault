/** Two leaks our own tests found, and the regression tests that keep them closed. test/findings.test.ts checks that the tests exist. */
export const LIVE_VERSION = 'version 3'
/** Tests in contracts/test/fork that run against a copy of BNB testnet. */
export const FORK_TESTS = 3
export const FORK_FILES = ['BnbTestnet.t.sol', 'LiveCode.t.sol']
export const FINDINGS = [
  {
    stolen: '777.00',
    color: 'bg-haze',
    title: "Reading a stranger's deposit",
    how: "The first version checked each deposit against the fund's live total. A refused deposit was a clue, and a few dozen of them spelled out someone else's amount.",
    impact: 'Any wallet could read one deposit of another wallet, to the cent.',
    fix: 'Now the check uses public numbers and the total from the last close. Nothing in the open round can answer back.',
    test: 'test_depositLimitDoesNotRevealOtherDeposits',
  },
  {
    stolen: '500.00',
    color: 'bg-sky',
    title: 'Unmasking a lone depositor',
    how: 'Blank moves counted as company. With one real deposit and two blanks, the total that whoever ran the fund could read was that one deposit.',
    impact: 'Whoever ran the fund could read the amount of a person who was alone in a round.',
    fix: 'Now the contract counts real deposits and withdrawals, in encrypted form. Below three, the total reads zero.',
    test: 'test_blankMovesDoNotExposeALoneDepositToTheManager',
  },
]
