// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

/// The fund's rules in plain numbers, written from the README rather than by calling the contract.
/// Keeps whole numbers wide, so that an overflow in the contract shows up as a difference.
contract PlainFund {
    struct Person {
        uint256 wallet;
        uint256 position;
        uint256 requested;
        uint256 creditSeen;
        uint256 askedIn;
        bool waiting;
    }

    struct Round {
        uint256 requested;
        uint256 paid;
        uint256 fill;
        uint256 pay;
        uint256 liquidAfter;
        uint256 crowd;
    }

    uint256 constant ONE = 4096;
    uint256 constant MAX_DEPOSIT = 2 ** 37;
    uint256 constant CAPACITY = 2 ** 50;
    uint256 constant INDEX = 4096 * 64;

    uint256 public liquid;
    uint256 public lockable;
    uint256 public active;
    uint256 public surplus;
    uint256 public owed;
    uint256 public round;
    uint256 owedAtSeal;
    uint256 index;
    uint256 requested;
    uint256 moves;
    uint256 crowd;
    uint256 leavers;
    uint256 joiners;
    uint256 immutable minCrowd;
    uint256 immutable yearlyBps;
    uint256 public funded;
    uint256 public committed;
    uint256 public interestPaid;
    uint256 allMoves;
    uint256 earnsUntil;
    uint256 lastLook;
    uint256 carry;
    Person[] people;
    Round[] rounds;
    bool reserveTaken;
    uint256[] public locks;

    constructor(uint256 count, uint256 wallet, uint256 minCrowd_, uint256 yearlyBps_) {
        minCrowd = minCrowd_;
        yearlyBps = yearlyBps_;
        for (uint256 i = 0; i < count; i++) {
            people.push(Person(wallet, 0, 0, 0, 0, false));
        }
    }

    function person(uint256 i) external view returns (Person memory) {
        return people[i];
    }

    function roundAt(uint256 i) external view returns (Round memory) {
        return rounds[i];
    }

    function move(uint256 i, uint256 deposit, uint256 withdraw) external {
        Person storage p = people[i];
        interest();
        _credit(p);
        if (p.waiting && p.askedIn < round) _collect(p);
        bool first = !p.waiting;

        moves++;
        allMoves++;
        bool fits = deposit <= MAX_DEPOSIT && owedAtSeal + moves * MAX_DEPOSIT <= CAPACITY;
        uint256 received = fits && deposit <= p.wallet ? deposit : 0;
        uint256 leaving = _min(withdraw, p.position + received);
        if (first) {
            crowd++;
            if (received > 0) joiners++;
            if (leaving > 0) leavers++;
        }
        p.wallet -= received;
        p.position = p.position + received - leaving;
        p.requested += leaving;
        p.waiting = true;
        p.askedIn = round;
        liquid += received;
        requested += leaving;
        active = active + received - leaving;
        owed += received;
    }

    function collect(uint256 i) external {
        _credit(people[i]);
        _collect(people[i]);
    }

    function putInYield(uint256 amount) external {
        funded += amount;
    }

    /// 100% a year is 10,000 points, and the index counts in 1/262,144ths. Whatever is left over waits.
    function interest() public {
        uint256 stop = _min(block.timestamp, earnsUntil);
        uint256 time = stop > lastLook ? stop - lastLook : 0;
        lastLook = block.timestamp;
        uint256 points = time * yearlyBps * INDEX + carry;
        carry = points % (10_000 * 365 days);
        uint256 growth = _min(points / (10_000 * 365 days), 4096);
        if (growth == 0) return;
        uint256 most = _min(allMoves * MAX_DEPOSIT, 2 * CAPACITY) + committed;
        uint256 cost = (most * growth) / INDEX + 1;
        if (committed + cost > funded) return;
        committed += cost;
        uint256 paid = (active * growth + INDEX - 1) / INDEX;
        index += growth;
        owed += paid;
        liquid += paid;
        interestPaid += paid;
    }

    function close() external {
        uint256 cash = liquid;
        reserveTaken = false;
        interest();
        // Exit costs from earlier rounds reach whoever is still in.
        uint256 rate = _ratio(surplus * 64, active);
        uint256 credited = (active * rate + INDEX - 1) / INDEX;
        index += rate;
        surplus -= credited;
        owed += credited;

        uint256 fill = _ratio(cash, requested);
        // Under a third (1,365 of 4,096) the cost climbs four times as fast.
        uint256 shortage = fill < 1365 ? 2 * ONE - 4 * fill : ONE - fill;
        uint256 pay = fill - (fill * shortage) / (ONE * 32);
        uint256 paid = (requested * pay) / ONE;
        uint256 cost = (requested * (fill - pay)) / ONE;
        liquid -= paid;
        lockable = liquid;
        surplus += cost;
        owed -= cost;
        owedAtSeal = owed;

        bool showOut = leavers >= minCrowd;
        rounds.push(
            Round(showOut ? requested : 0, showOut ? paid : 0, fill, pay, joiners >= minCrowd ? liquid : 0, crowd)
        );
        round++;
        (requested, moves, crowd, leavers, joiners) = (0, 0, 0, 0, 0);
    }

    function announce() external {
        locks.push(0);
    }

    /// A quarter of what was owed at the last close has to stay behind.
    function lock(uint256 id, uint256 amount, uint256 until) external {
        interest();
        earnsUntil = until;
        if (!reserveTaken) {
            uint256 reserve = owedAtSeal / 4;
            lockable = lockable > reserve ? lockable - reserve : 0;
            reserveTaken = true;
        }
        amount = _min(amount, lockable);
        lockable -= amount;
        liquid -= amount;
        locks[id] = amount;
    }

    function unlock(uint256 id) external {
        liquid += locks[id];
    }

    function _credit(Person storage p) private {
        uint256 credit = (p.position * (index - p.creditSeen)) / INDEX;
        p.position += credit;
        active += credit;
        p.creditSeen = index;
    }

    function _collect(Person storage p) private {
        Round storage r = rounds[p.askedIn];
        uint256 pay = (p.requested * r.pay) / ONE;
        uint256 back = (p.requested * (ONE - r.fill)) / ONE;
        p.wallet += pay;
        p.position += back;
        p.requested = 0;
        p.waiting = false;
        active += back;
        owed -= pay;
    }

    function _ratio(uint256 a, uint256 b) private pure returns (uint256) {
        return a >= b ? ONE : (a * ONE) / b;
    }

    function _min(uint256 a, uint256 b) private pure returns (uint256) {
        return a < b ? a : b;
    }
}

/// Runs the encrypted fund and the plain one side by side through random rounds and compares every number.
contract ModelTest is Base {
    uint256 constant PEOPLE = 5;
    uint256 constant ROUNDS = 6;
    // From `forge inspect Parivault storageLayout`. The contract offers no way to read these.
    uint256 constant LOCKABLE_SLOT = 3;
    uint256 constant ACTIVE_SLOT = 4;
    uint256 constant SURPLUS_SLOT = 5;
    uint256 constant OWED_SLOT = 7;
    uint64 constant START = 200_000 * USD;

    PlainFund plain;
    address[] who;

    struct Plan {
        uint64 amount;
        uint256 round;
    }
    Plan[] plans;
    uint256[] closedAt; // of each round
    uint64[] unlocksAt;
    bool[] unlocked;

    function setUp() public override {
        super.setUp();
        disableHCULimits();
        fund = new Parivault(token, manager.addr, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 64);
        plain = new PlainFund(PEOPLE, START, CROWD, YIELD_BPS);
        for (uint256 i = 0; i < PEOPLE; i++) {
            who.push(makeAddr(string.concat("person", vm.toString(i))));
            token.mint(who[i], START);
            vm.prank(who[i]);
            token.setOperator(address(fund), type(uint48).max);
        }
    }

    /// forge-config: default.fuzz.runs = 24
    function testFuzz_fundMatchesThePlainRules(uint256 seed) public {
        // From nothing to more than enough, so that interest also runs out part of the way.
        uint64 yield = uint64(_pick(seed, 0, 97) % 3) * 100_000 * USD;
        _fundYield(yield);
        plain.putInYield(yield);
        for (uint256 r = 0; r < ROUNDS; r++) {
            uint256 turns = 2 + _pick(seed, r, 90) % 6;
            for (uint256 t = 0; t < turns; t++) {
                _randomMove(seed, r, t);
                // In the middle of a round, when the cash differs from what was there at the last close.
                if (_pick(seed, r, 100 + t) % 4 == 0) _startPlanned(r);
                if (_pick(seed, r, 150 + t) % 5 == 0) _plan(_amount(_pick(seed, r, 200 + t), 600_000 * USD), r);
            }
            if (_pick(seed, r, 91) % 2 == 0) _collectSomeone(_pick(seed, r, 92) % PEOPLE);
            // Mostly short, so that locks can start. After a long round they have lapsed.
            uint256 dice = _pick(seed, r, 93);
            vm.warp(block.timestamp + (dice >> 8) % (dice % 4 == 0 ? 2 days : EPOCH));
            _seal();
            closedAt.push(block.timestamp);
            plain.close();
            _compareRound(r);
            if (_pick(seed, r, 94) % 3 != 0) _startPlanned(r + 1);
            _unlockMatured();
            _comparePeople();
        }
    }

    function _randomMove(uint256 seed, uint256 r, uint256 t) private {
        uint256 dice = _pick(seed, r, t);
        uint256 i = dice % PEOPLE;
        // Three kinds of round: people arriving, people running, and both mixed with blank moves.
        uint256 mood = _pick(seed, r, 96) % 3;
        bool joins = mood == 0 || (mood == 2 && (dice >> 8) % 2 == 0);
        bool leaves = mood == 1 || (mood == 2 && (dice >> 9) % 2 == 0);
        uint64 deposit = joins ? _amount(dice >> 16, 150_000 * USD) : 0;
        uint64 withdraw = leaves ? _amount(dice >> 90, 250_000 * USD) : 0;
        _move(who[i], deposit, withdraw);
        plain.move(i, deposit, withdraw);
    }

    /// Sizes from one unit up to more than the person has or the fund accepts, with the exact limits mixed in.
    function _amount(uint256 dice, uint64 most) private pure returns (uint64) {
        uint256 kind = dice % 8;
        if (kind == 0) return uint64(1) << 37;
        if (kind == 1) return (uint64(1) << 37) + 1;
        if (kind == 2) return type(uint64).max;
        if (kind == 3) return uint64((dice >> 8) % 5_000);
        return uint64((dice >> 8) % most);
    }

    function _collectSomeone(uint256 i) private {
        PlainFund.Person memory p = plain.person(i);
        if (!p.waiting || p.askedIn >= plain.round()) return;
        fund.settle(who[i]);
        plain.collect(i);
    }

    function _plan(uint64 amount, uint256 r) private {
        assertEq(_announce(amount), plans.length);
        plans.push(Plan(amount, r));
        unlocksAt.push(0);
        unlocked.push(false);
        plain.announce();
    }

    /// Starts what was announced two rounds ago. Anything older has lapsed.
    function _startPlanned(uint256 r) private {
        for (uint256 id = 0; id < plans.length; id++) {
            if (unlocksAt[id] != 0) continue;
            if (plans[id].round + 2 != r) {
                vm.expectRevert(abi.encodeWithSelector(Parivault.WrongEpoch.selector, plans[id].round + 2));
                fund.startTranche(id);
                continue;
            }
            if (block.timestamp >= closedAt[plans[id].round] + 4 * EPOCH) {
                vm.expectRevert(Parivault.Lapsed.selector);
                fund.startTranche(id);
                continue;
            }
            fund.startTranche(id);
            unlocksAt[id] = uint64(block.timestamp) + TERM;
            plain.lock(id, plans[id].amount, unlocksAt[id]);
            assertEq(fund.trancheOf(id).unlocksAt, unlocksAt[id], "unlocks at");
            assertEq(plaintextOf(fund.trancheOf(id).amount), plain.locks(id), "lock");
        }
    }

    function _unlockMatured() private {
        for (uint256 id = 0; id < unlocksAt.length; id++) {
            if (unlocked[id] || unlocksAt[id] == 0 || block.timestamp < unlocksAt[id]) continue;
            fund.returnTranche(id);
            plain.unlock(id);
            unlocked[id] = true;
        }
    }

    function _compareRound(uint256 r) private {
        Parivault.Epoch memory e = fund.epochOf(uint64(r));
        PlainFund.Round memory p = plain.roundAt(r);
        assertTrue(decryptPublic(e.solvent), "solvent");
        assertEq(plaintextOf(e.fillRatio), p.fill, "fill");
        assertEq(plaintextOf(e.payRatio), p.pay, "pay");
        assertEq(plaintextOf(e.requested), p.requested, "requested");
        assertEq(plaintextOf(e.paid), p.paid, "paid");
        assertEq(plaintextOf(e.liquidAfter), p.liquidAfter, "liquid after");
        assertEq(e.crowd, p.crowd, "crowd");
    }

    function _comparePeople() private {
        assertEq(plaintextOf(fund.liquid()), plain.liquid(), "liquid");
        assertEq(_stored(LOCKABLE_SLOT), plain.lockable(), "lockable");
        assertEq(_stored(ACTIVE_SLOT), plain.active(), "active");
        assertEq(_stored(SURPLUS_SLOT), plain.surplus(), "surplus");
        assertEq(_stored(OWED_SLOT), plain.owed(), "owed");
        assertEq(fund.yieldCommitted(), plain.committed(), "committed");
        assertLe(plain.interestPaid(), plain.committed(), "paid more interest than was set aside");
        uint256 held = PEOPLE * uint256(START) + plain.funded();
        for (uint256 i = 0; i < PEOPLE; i++) {
            PlainFund.Person memory p = plain.person(i);
            held -= p.wallet;
            assertEq(_wallet(who[i]), p.wallet, "wallet");
            if (fund.holderOf(who[i]).requestEpoch == 0 && !p.waiting && p.position == 0) continue; // never moved
            assertEq(_position(who[i]), p.position, "position");
            if (p.waiting) assertEq(plaintextOf(fund.holderOf(who[i]).requested), p.requested, "request");
        }
        assertEq(_wallet(address(fund)), held, "held");
        assertGe(held, plain.owed() + plain.surplus() + plain.funded() - plain.committed(), "owes more than it holds");
    }

    function _stored(uint256 slot) private returns (uint256) {
        return plaintextOf(euint64.wrap(vm.load(address(fund), bytes32(slot))));
    }

    function _pick(uint256 seed, uint256 r, uint256 t) private pure returns (uint256) {
        return uint256(keccak256(abi.encode(seed, r, t)));
    }
}
