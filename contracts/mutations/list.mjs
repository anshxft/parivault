const FUND = 'src/Parivault.sol'
const COUNCIL = 'src/Council.sol'
const RATIO = 'src/EncryptedRatio.sol'

/** Each entry takes one safeguard out of the contracts. The tests are only worth something if they notice. */
export const MUTATIONS = [
  { name: 'The manager may pass in an encrypted number it was never given', file: FUND, find: '        if (!FHE.isSenderAllowed(amount)) revert NotYourAmount();\n' },
  { name: 'Money set aside for interest counts as cover for what is owed', file: FUND, find: 'FHE.add(FHE.add(_owed, _surplus), setAside)', put: 'FHE.add(_owed, _surplus)' },
  { name: 'A new deposit earns interest for the time before it', file: FUND, find: '        _accrueYield(); // first, so that a new deposit earns nothing for the time before it\n' },
  { name: 'Time before a late start of a lock earns interest', file: FUND, find: '        _accrueYield();\n        if (!_reserveTaken)', put: '        if (!_reserveTaken)' },
  { name: 'Interest is owed but never becomes cash', file: FUND, find: '        _liquid = FHE.allowThis(FHE.add(_liquid, paid));\n' },
  { name: 'Interest is paid but not booked as owed', file: FUND, find: '        _owed = FHE.allowThis(FHE.add(_owed, paid));\n' },
  { name: 'Interest may run past what was funded', file: FUND, find: 'if (yieldCommitted + worst > yieldFunded) return;' },
  { name: 'The exit cost has no second slope for a deep shortage', file: FUND, find: 'FHE.select(FHE.lt(fill, DEEP_SHORTAGE), deep, mild)', put: 'mild' },
  { name: 'One council member can lock alone', file: COUNCIL, find: '        if (msg.sender == p.proposer) revert NeedsSecondMember();\n' },
  { name: 'One person can take two council seats', file: COUNCIL, find: ' || isMember[member]' },
  { name: 'The council can be pointed at a fund it does not manage', file: COUNCIL, find: '        if (fund_.manager() != address(this)) revert NotThisCouncil();\n' },
  { name: 'A lock can start in the round it was announced in', file: FUND, find: '        if (currentEpoch != t.announcedIn + NOTICE) revert WrongEpoch(t.announcedIn + NOTICE);\n' },
  { name: 'A lock can start one round after a last-second announcement', file: FUND, find: 'NOTICE = 2;', put: 'NOTICE = 1;' },
  { name: 'An announcement stays good for as long as the round is open', file: FUND, find: '        if (block.timestamp >= _epochs[t.announcedIn].sealedAt + LAPSES_AFTER * epochLength) revert Lapsed();\n' },
  { name: 'The council chooses when an announcement starts to age', file: FUND, find: '_epochs[t.announcedIn].sealedAt + LAPSES_AFTER', put: '_epochs[currentEpoch - 1].sealedAt + LAPSES_AFTER' },
  { name: 'Locks leave no reserve', file: FUND, find: '        if (!_reserveTaken) _takeReserve();\n' },
  { name: 'The reserve is taken for every lock instead of once', file: FUND, find: '        _reserveTaken = true;\n' },
  { name: 'The reserve is only kept in the first round', file: FUND, find: '        _reserveTaken = false;\n' },
  { name: 'People can join a round after its time is up', file: FUND, find: '            if (currentMoves != 0) revert EpochOver();\n' },
  { name: 'The clock of an empty round does not start again', file: FUND, find: '            epochStartedAt = uint64(block.timestamp);\n        }\n', put: '        }\n' },
  { name: 'A lock that never started can be returned', file: FUND, find: '        if (t.unlocksAt == 0) revert NotStarted();\n' },
  { name: 'A lock can start twice', file: FUND, find: '        if (t.unlocksAt != 0) revert AlreadyDone();\n' },
  { name: 'Exit costs vanish instead of going to those who stay', file: FUND, find: '        _surplus = FHE.allowThis(FHE.add(_surplus, exitCost));\n' },
  { name: 'Payouts ignore the exit cost', file: FUND, find: 'requested.apply_(e.payRatio)', put: 'requested.apply_(e.fillRatio)' },
  { name: 'The ratio picks the wrong pair of bits', file: RATIO, find: 'FHE.select(fits[1], fits[2], fits[0])', put: 'fits[0]' },
  { name: 'The ratio drops its last bit', file: RATIO, find: 'FHE.or(ratio, uint16(1) << low), ratio)', put: 'ratio, ratio)' },
  { name: 'An expired suggestion can still be approved', file: COUNCIL, find: '        if (block.timestamp >= p.expiresAt) revert Expired();\n' },
]
