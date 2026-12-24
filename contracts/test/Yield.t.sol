// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

/// Interest: who earns it, when, and what it must not give away. Exact amounts are checked in Model.t.sol.
contract YieldTest is Base {
    uint256 constant OWED_SLOT = 7; // forge inspect Parivault storage
    address eve = makeAddr("eve");

    function setUp() public override {
        super.setUp();
        disableHCULimits(); // many user transactions share one forge transaction; Parivault.t.sol checks cost
    }

    function test_positionsEarnWhileMoneyIsLocked() public {
        _open(1_000_000 * USD);
        _lock(500 * USD);
        vm.warp(block.timestamp + 1 hours);
        _move(alice.addr, 0, 0);
        // 500% a year on 1,000 for an hour is 0.57.
        assertApproxEqAbs(_position(alice.addr), 1_000 * USD + 570_776, 4_000);
    }

    function test_nothingIsEarnedWithoutALock() public {
        _open(1_000_000 * USD);
        vm.warp(block.timestamp + 1 days);
        _move(alice.addr, 0, 0);
        assertEq(_position(alice.addr), 1_000 * USD);
    }

    function test_earningStopsWhenTheLockEnds() public {
        _open(1_000_000 * USD);
        _lock(500 * USD);
        uint256 start = block.timestamp;
        vm.warp(start + TERM);
        _move(alice.addr, 0, 0);
        uint64 atTheEnd = _position(alice.addr);
        assertGt(atTheEnd, 1_000 * USD);
        _seal();
        vm.warp(start + 3 * TERM);
        _move(alice.addr, 0, 0);
        assertEq(_position(alice.addr), atTheEnd);
    }

    /// The quiet time between two locks must not be paid for once the second one starts.
    function test_timeBetweenLocksEarnsNothing() public {
        _open(1_000_000 * USD);
        _lock(500 * USD);
        vm.warp(block.timestamp + TERM);
        _move(alice.addr, 0, 0);
        uint64 earned = _position(alice.addr);
        vm.warp(block.timestamp + 1 hours);
        _lock(100 * USD);
        _move(alice.addr, 0, 0);
        assertEq(_position(alice.addr), earned);
    }

    /// The same for a lock that is started late, some time after the round was closed.
    function test_timeBeforeALateStartEarnsNothing() public {
        _open(1_000_000 * USD);
        _lock(500 * USD);
        vm.warp(block.timestamp + TERM);
        uint256 id = _announce(100 * USD);
        _seal();
        _seal();
        _move(alice.addr, 0, 0);
        uint64 earned = _position(alice.addr);
        vm.warp(block.timestamp + EPOCH - 1);
        fund.startTranche(id);
        vm.warp(block.timestamp + 1);
        fund.seal();
        _move(alice.addr, 0, 0);
        assertEq(_position(alice.addr), earned);
    }

    /// Paying per lock would let a manager with a position empty the reserve by locking nothing many times.
    function test_manyLocksEarnNoMoreThanOne() public {
        _open(1_000_000 * USD);
        uint256 start = vm.snapshotState();
        uint64 one = _earnedWithLocks(1);
        vm.revertToState(start);
        assertEq(_earnedWithLocks(12), one);
    }

    /// Paying when a lock ends would let anyone deposit just before and take interest for the whole term.
    function test_depositJustBeforeTheLockEndsEarnsNothingForThePast() public {
        _open(1_000_000 * USD);
        uint256 id = _lock(500 * USD);
        _enrol(eve);
        vm.warp(block.timestamp + TERM);
        _move(eve, 1_000 * USD, 0);
        fund.returnTranche(id);
        _seal();
        _move(eve, 0, 0);
        assertEq(_position(eve), 1_000 * USD);
    }

    /// Eve's own interest is all she can read. It must be the same whatever others hold and whatever is locked.
    function test_interestTellsNothingAboutLocksOrOtherHolders() public {
        _enrol(eve);
        _fundYield(1_000_000 * USD);
        uint256 start = vm.snapshotState();
        uint64 first = _eveEarnsBeside(250 * USD, 10 * USD);
        vm.revertToState(start);
        uint64 second = _eveEarnsBeside(90_000 * USD, 80_000 * USD);
        assertGt(first, 1_000 * USD);
        assertEq(first, second, "eve can tell the two funds apart");
    }

    /// Too little for the worst case means none at all, and that decision is made from public numbers.
    function test_anUnderfundedReservePaysNothingAndStaysSolvent() public {
        _open(1);
        _lock(500 * USD);
        vm.warp(block.timestamp + 1 days);
        _move(alice.addr, 0, 0);
        assertEq(_position(alice.addr), 1_000 * USD);
        assertEq(fund.yieldCommitted(), 0);
        _seal();
        assertTrue(decryptPublic(fund.epochOf(2).solvent));
    }

    /// The answer must stay "no" while principal is missing, however much is set aside for interest.
    function test_yieldReserveDoesNotHideAShortfall() public {
        _open(1_000_000 * USD);
        // One token goes missing from the fund's balance.
        (externalEuint64 one, bytes memory proof) = encryptUint64(1 * USD, address(token), address(fund));
        vm.prank(address(fund));
        token.confidentialTransfer(eve, one, proof);
        _seal();
        assertFalse(decryptPublic(fund.epochOf(1).solvent));
    }

    function test_fundingIsLimitedAndNeedsRealTokens() public {
        uint64 tooMuch = fund.CAPACITY() + 1;
        vm.expectRevert(Parivault.TooMuchYield.selector);
        fund.fundYield(tooMuch);
        vm.expectRevert();
        fund.fundYield(5 * USD); // no tokens, no approval
        assertEq(fund.yieldFunded(), 0);
    }

    /// Interest is real money: everyone can take it out, and the books cover it however late it is collected.
    function test_everyoneCanLeaveWithTheirInterest() public {
        _open(1_000_000 * USD);
        for (uint256 i = 0; i < 4; i++) {
            _lock(700 * USD);
            vm.warp(block.timestamp + TERM);
            fund.returnTranche(i);
            _seal();
            assertTrue(decryptPublic(fund.epochOf(fund.currentEpoch() - 1).solvent));
        }
        _move(alice.addr, 0, 0);
        _move(bob.addr, 0, 0);
        _move(carol.addr, 0, 0);
        euint64 owed = euint64.wrap(vm.load(address(fund), bytes32(OWED_SLOT)));
        assertGe(plaintextOf(owed), _position(alice.addr) + _position(bob.addr) + _position(carol.addr));

        address[3] memory who = [alice.addr, bob.addr, carol.addr];
        for (uint256 i = 0; i < 3; i++) _move(who[i], 0, type(uint64).max);
        _seal();
        for (uint256 i = 0; i < 3; i++) {
            fund.settle(who[i]);
            assertGt(_wallet(who[i]), 1_000_000 * USD);
            assertEq(_position(who[i]), 0);
        }
    }

    function _open(uint64 yield) private {
        _move(alice.addr, 1_000 * USD, 0);
        _move(bob.addr, 1_000 * USD, 0);
        _move(carol.addr, 1_000 * USD, 0);
        _seal();
        _fundYield(yield);
    }

    function _earnedWithLocks(uint256 count) private returns (uint64) {
        for (uint256 again = 0; again < 2; again++) {
            for (uint256 i = 0; i < count; i++) _announce(0);
            _seal();
            _seal();
            for (uint256 i = 0; i < count; i++) fund.startTranche(again * count + i);
            vm.warp(block.timestamp + 1 days);
        }
        _move(alice.addr, 0, 0);
        return _position(alice.addr);
    }

    function _eveEarnsBeside(uint64 others, uint64 locked) private returns (uint64) {
        _move(eve, 1_000 * USD, 0);
        _move(alice.addr, others, 0);
        _seal();
        _lock(locked);
        vm.warp(block.timestamp + 1 days);
        _seal();
        _move(eve, 0, 0);
        return _position(eve);
    }
}
