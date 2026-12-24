// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FhevmHCUMeter} from "@fhevm/forge/IFhevm.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

/// What people can count on before they decide: when a round ends, when money can be locked, and how much.
contract CommitmentsTest is Base {
    uint8 constant QUARTER = 64;

    function setUp() public override {
        super.setUp();
        disableHCULimits();
        fund = new Parivault(token, manager.addr, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, QUARTER);
        address[3] memory who = [alice.addr, bob.addr, carol.addr];
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(who[i]);
            token.setOperator(address(fund), type(uint48).max);
            _move(who[i], 1_000 * USD, 0);
        }
        _seal();
    }

    /// The manager used to be able to lock cash after seeing that people were asking for it.
    function test_requestsAlreadyMadeAreSafeFromANewLock() public {
        _move(alice.addr, 0, 1_000 * USD);
        uint256 id = _announce(type(uint64).max);
        for (uint256 i = 0; i < 2; i++) {
            vm.expectRevert(abi.encodeWithSelector(Parivault.WrongEpoch.selector, 3));
            fund.startTranche(id);
            _seal();
        }
        fund.startTranche(id);
        fund.settle(alice.addr);
        assertEq(_wallet(alice.addr), 1_000_000 * USD);
    }

    /// Two members could wait until a round took no more moves, announce, close it and lock, all at once.
    function test_aLastMinuteAnnouncementLeavesTimeToLeave() public {
        _move(alice.addr, 0, 0);
        vm.warp(block.timestamp + EPOCH); // nobody can join this round any more
        uint256 id = _announce(type(uint64).max);
        fund.seal();
        vm.expectRevert(abi.encodeWithSelector(Parivault.WrongEpoch.selector, 3));
        fund.startTranche(id);
        _move(bob.addr, 0, 1_000 * USD); // sees it and leaves
        _seal();
        fund.startTranche(id);
        fund.settle(bob.addr);
        assertEq(_wallet(bob.addr), 1_000_000 * USD);
    }

    function test_anAnnouncementLapses() public {
        uint256 id = _announce(100 * USD);
        _seal();
        _seal();
        _seal();
        vm.expectRevert(abi.encodeWithSelector(Parivault.WrongEpoch.selector, 3));
        fund.startTranche(id);
        vm.expectRevert(Parivault.NotStarted.selector);
        fund.returnTranche(id);
        assertEq(plaintextOf(fund.liquid()), 3_000 * USD);
    }

    /// An epoch nobody joins stays open. An announcement must not wait in it for a bad day.
    function test_anAnnouncementLapsesInAnEpochThatNeverCloses() public {
        uint256 id = _announce(100 * USD);
        _seal();
        uint256 lapsesAt = block.timestamp + 4 * EPOCH;
        _seal();
        vm.warp(lapsesAt);
        vm.expectRevert(Parivault.Lapsed.selector);
        fund.startTranche(id);
        _move(alice.addr, 0, 100 * USD); // restarts the clock of the epoch, but not of the lock
        vm.expectRevert(Parivault.Lapsed.selector);
        fund.startTranche(id);
    }

    /// The council must not leave the epoch of notice open for weeks and then close it and lock on the same day.
    function test_anAnnouncementCannotWaitInAnEmptyEpochOfNotice() public {
        uint256 id = _announce(100 * USD);
        _seal();
        vm.warp(block.timestamp + 30 days);
        fund.seal();
        vm.expectRevert(Parivault.Lapsed.selector);
        fund.startTranche(id);
    }

    /// A first move after the time is up restarts the clock of the epoch of notice. There is room for that.
    function test_aLockCanStillStartAfterALateFirstMove() public {
        uint256 id = _announce(100 * USD);
        _seal();
        vm.warp(block.timestamp + 2 * EPOCH - 1);
        _move(alice.addr, 0, 0);
        _seal();
        fund.startTranche(id);
    }

    /// If nobody closes the empty epoch of notice when it is due, a late move can use up the time that is left.
    function test_knownLimit_aLockLapsesIfNobodyClosesTheEpochOfNotice() public {
        uint256 id = _announce(100 * USD);
        _seal();
        vm.warp(block.timestamp + 3 * EPOCH);
        _move(alice.addr, 0, 0);
        _seal();
        vm.expectRevert(Parivault.Lapsed.selector);
        fund.startTranche(id);
    }

    /// While the epoch of the announcement itself stays empty and open, the announcement does not age. The whole
    /// epoch of notice still comes after it, so this gives the council nothing over announcing again.
    function test_knownLimit_anAnnouncementWaitsWhileItsOwnEpochIsOpen() public {
        uint256 id = _announce(100 * USD);
        vm.warp(block.timestamp + 30 days);
        fund.seal();
        uint256 closed = block.timestamp;
        vm.expectRevert(abi.encodeWithSelector(Parivault.WrongEpoch.selector, 3));
        fund.startTranche(id);
        _seal();
        assertGe(block.timestamp, closed + EPOCH);
        fund.startTranche(id);
    }

    function test_aTrancheStartsOnce() public {
        uint256 id = _lock(100 * USD);
        vm.expectRevert(Parivault.AlreadyDone.selector);
        fund.startTranche(id);
    }

    /// A quarter of what is owed stays in cash, whether it is asked for at once or in slices.
    function test_aLockComesBackOnce() public {
        _move(alice.addr, 1_000 * USD, 0);
        uint256 id = _lock(500 * USD);
        vm.warp(block.timestamp + TERM);
        fund.returnTranche(id);
        uint64 cash = plaintextOf(fund.liquid());
        vm.expectRevert(Parivault.AlreadyDone.selector);
        fund.returnTranche(id);
        assertEq(plaintextOf(fund.liquid()), cash);
    }

    function test_locksLeaveTheReserve() public {
        uint256 first = _announce(2_000 * USD);
        uint256 second = _announce(2_000 * USD);
        _seal();
        _seal();
        fund.startTranche(first);
        fund.startTranche(second);
        assertEq(plaintextOf(fund.trancheOf(second).amount), 250 * USD);
        assertEq(plaintextOf(fund.liquid()), 750 * USD);
        _lock(type(uint64).max);
        assertEq(plaintextOf(fund.liquid()), 750 * USD);
    }

    /// With less cash than the reserve nothing can be locked, and the manager is not told so.
    function test_nothingIsLockedBelowTheReserveAndNobodyLearnsIt() public {
        _lock(type(uint64).max); // 750 left
        _move(alice.addr, 0, 500 * USD);
        uint256 id = _lock(100 * USD); // seals the withdrawal: 250 left, less than a quarter
        euint64 locked = fund.trancheOf(id).amount;
        assertEq(plaintextOf(locked), 0);
        vm.expectRevert();
        this.decryptAs(locked, manager.key);
    }

    /// Late to press "close" must not mean more time for some people to join.
    function test_nobodyJoinsARoundAfterItsTimeIsUp() public {
        _move(alice.addr, 0, 100 * USD);
        vm.warp(block.timestamp + EPOCH - 1);
        _move(bob.addr, 0, 100 * USD);
        vm.warp(block.timestamp + 1);
        (externalEuint64 zero, bytes memory proof) = encryptUint64(0, address(fund), carol.addr);
        vm.prank(carol.addr);
        vm.expectRevert(Parivault.EpochOver.selector);
        fund.move(zero, zero, proof);
        vm.warp(block.timestamp + 3 days);
        fund.seal();
        _move(carol.addr, 0, 0);
        assertEq(fund.epochOf(1).crowd, 2);
    }

    /// An empty round has no one to be fair to, so nobody has to pay for closing it.
    function test_theClockOfAnEmptyRoundStartsWithTheFirstMove() public {
        vm.warp(block.timestamp + 30 days);
        _move(alice.addr, 0, 100 * USD);
        uint256 start = block.timestamp;
        assertEq(fund.epochStartedAt(), start);
        vm.expectRevert(abi.encodeWithSelector(Parivault.EpochStillOpen.selector, start + EPOCH));
        fund.seal();
        vm.warp(start + EPOCH);
        fund.seal();
        assertEq(fund.epochOf(1).startedAt, start);
        assertEq(fund.epochOf(1).sealedAt, start + EPOCH);
    }

    function test_startingALockWithAReserveIsCheap() public {
        uint256 id = _announce(100 * USD);
        _fundYield(1_000_000 * USD);
        _seal();
        _seal();
        resetHCU();
        fund.startTranche(id);
        FhevmHCUMeter memory m = lastHCU();
        emit log_named_uint("start a lock total", m.transaction);
        emit log_named_uint("start a lock depth", m.maxHandle);
        assertLe(m.transaction, 2_000_000);
        assertLe(m.maxHandle, 1_500_000);
    }
}
