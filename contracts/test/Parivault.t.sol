// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FhevmHCUMeter} from "@fhevm/forge/IFhevm.sol";
import {Vm} from "forge-std/Vm.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

contract ParivaultTest is Base {
    function test_calmEpochPaysInFull() public {
        _move(alice.addr, 1_000 * USD, 0);
        _move(alice.addr, 0, 400 * USD);
        _seal();
        fund.settle(alice.addr);

        assertEq(_wallet(alice.addr), 999_400 * USD);
        assertEq(_position(alice.addr), 600 * USD);
    }

    /// The core promise: in a run everyone gets the same ratio, whoever clicked first.
    function test_runPaysEveryoneTheSameRatio() public {
        _depositThree(1_000 * USD);
        _seal();
        _settleThree();
        _lock(2_250 * USD); // 750 liquid against 3,000 owed

        resetHCU();
        _move(alice.addr, 0, 1_000 * USD);
        resetHCU();
        _move(bob.addr, 0, 1_000 * USD);
        resetHCU();
        _move(carol.addr, 0, 1_000 * USD);
        resetHCU();
        _seal();
        _settleThree();

        // A quarter is filled, and the shortage costs 32/4096 of the request: (1024 - 32) / 4096.
        uint64 paid = 242_187_500;
        assertEq(_wallet(alice.addr), 999_000 * USD + paid);
        assertEq(_wallet(bob.addr), 999_000 * USD + paid);
        assertEq(_wallet(carol.addr), 999_000 * USD + paid);
        assertEq(_position(alice.addr), 750 * USD);
    }

    function test_unfilledPartIsRedeemableAfterTrancheReturns() public {
        _depositThree(1_000 * USD);
        _seal();
        resetHCU();
        uint256 id = _lock(3_000 * USD);
        resetHCU();
        _move(alice.addr, 0, 1_000 * USD);
        _seal();
        fund.settle(alice.addr);
        assertEq(_wallet(alice.addr), 999_000 * USD);

        vm.expectRevert();
        fund.returnTranche(id);
        vm.warp(block.timestamp + TERM);
        fund.returnTranche(id);

        resetHCU();
        _move(alice.addr, 0, 1_000 * USD);
        resetHCU();
        _seal();
        fund.settle(alice.addr);
        assertEq(_wallet(alice.addr), 1_000_000 * USD);
    }

    function test_cannotRedeemMoreThanPosition() public {
        _move(alice.addr, 100 * USD, 0);
        _move(bob.addr, 100 * USD, 0);
        resetHCU();
        _move(alice.addr, 0, 5_000 * USD);
        _seal();
        fund.settle(alice.addr);
        assertEq(_wallet(alice.addr), 1_000_000 * USD);
        assertEq(_position(bob.addr), 100 * USD);
    }

    function test_unfundedDepositCreditsNothing() public {
        _move(alice.addr, 2_000_000 * USD, 0);
        assertEq(_position(alice.addr), 0);
    }

    function test_depositAboveCapacityMovesNothing() public {
        uint64 tooMuch = fund.CAPACITY() + 1;
        token.mint(alice.addr, tooMuch);
        _move(alice.addr, tooMuch, 0);
        assertEq(_position(alice.addr), 0);
    }

    function test_depositLimitIsExact() public {
        uint64 most = fund.MAX_DEPOSIT();
        _move(alice.addr, most, 0);
        assertEq(_position(alice.addr), most);
        _move(bob.addr, most + 1, 0);
        assertEq(_position(bob.addr), 0);
    }

    /// Room is reserved per move, so the 8,192nd move of an epoch is the last that can deposit.
    function test_depositsStopWhenMovesHaveReservedAllRoom() public {
        _setMoves(8_191);
        _move(alice.addr, 5 * USD, 0);
        assertEq(_position(alice.addr), 5 * USD);
        _move(bob.addr, 5 * USD, 0);
        assertEq(_position(bob.addr), 0);
    }

    function test_reservedRoomAccountsForMoneyAlreadyInTheFund() public {
        _move(alice.addr, 5 * USD, 0);
        _seal();
        resetHCU();
        _setMoves(8_191);
        _move(bob.addr, 5 * USD, 0);
        assertEq(_position(bob.addr), 0);
        _seal(); // frees the reserved room
        resetHCU();
        _move(bob.addr, 5 * USD, 0);
        assertEq(_position(bob.addr), 5 * USD);
    }

    function test_settleOnlyOnce() public {
        _move(alice.addr, 100 * USD, 50 * USD);
        _seal();
        fund.settle(alice.addr);
        vm.expectRevert(Parivault.NothingToSettle.selector);
        fund.settle(alice.addr);
    }

    function test_sealWaitsForEpochEnd() public {
        vm.expectRevert();
        fund.seal();
    }

    function test_onlyManagerLocks() public {
        vm.expectRevert(Parivault.NotManager.selector);
        fund.announceTranche(externalEuint64.wrap(0), "");
        vm.expectRevert(Parivault.NotManager.selector);
        fund.announceTranche(euint64.wrap(0));
    }

    /// An observer comparing logs must not be able to tell a deposit from an exit or a decoy.
    function test_depositRedeemAndDecoyLookIdentical() public {
        _depositThree(100 * USD);
        _seal();
        _settleThree();

        bytes32 deposit = _shapeOfMove(alice.addr, 10 * USD, 0);
        bytes32 redeem = _shapeOfMove(bob.addr, 0, 10 * USD);
        bytes32 decoy = _shapeOfMove(carol.addr, 0, 0);
        assertEq(deposit, redeem);
        assertEq(redeem, decoy);
    }

    function _setMoves(uint64 count) private {
        uint256 slot = uint256(vm.load(address(fund), 0)); // currentMoves: slot 0, byte 20
        slot = (slot & ~(uint256(type(uint64).max) << 160)) | (uint256(count) << 160);
        vm.store(address(fund), 0, bytes32(slot));
        assertEq(fund.currentMoves(), count);
    }

    function test_hcuStaysInsideProtocolLimits() public {
        _move(alice.addr, 1, 0);
        resetHCU();
        _seal();
        fund.settle(alice.addr);
        resetHCU();
        _move(alice.addr, 1, 0);
        _report("move without settlement", lastHCU());
        resetHCU();
        _depositThree(1_000 * USD);
        _seal();
        resetHCU();
        uint256 id = _announce(2_900 * USD);
        _report("announce", lastHCU());
        resetHCU();
        _seal();
        resetHCU();
        _seal();
        resetHCU();
        fund.startTranche(id);
        _report("start a lock", lastHCU());
        _fundYield(1_000_000 * USD); // so that every call below also pays interest
        vm.warp(block.timestamp + 5 minutes);
        resetHCU();
        _move(alice.addr, 0, 900 * USD);
        _report("move", lastHCU());
        assertGt(fund.yieldCommitted(), 0);
        vm.warp(block.timestamp + EPOCH);
        resetHCU();
        fund.seal();
        _report("seal", lastHCU());
        resetHCU();
        fund.settle(alice.addr);
        _report("settle", lastHCU());
        resetHCU();
        _move(bob.addr, 5 * USD, 5 * USD);
        _report("move with settlement", lastHCU());
    }

    /// forge-config: default.fuzz.runs = 24
    function testFuzz_fundNeverOwesMoreThanItHolds(uint64 a, uint64 b, uint64 ra, uint64 rb, uint64 locked) public {
        a = uint64(bound(a, 0, fund.MAX_DEPOSIT()));
        b = uint64(bound(b, 0, fund.MAX_DEPOSIT()));
        _move(alice.addr, a, 0);
        _move(bob.addr, b, 0);
        resetHCU();
        _seal();
        resetHCU();
        _lock(locked);
        resetHCU();
        _move(alice.addr, 0, ra);
        resetHCU();
        _move(bob.addr, 0, rb);
        resetHCU();
        _seal();
        resetHCU();
        fund.settle(alice.addr);
        fund.settle(bob.addr);

        uint64 positions = _position(alice.addr) + _position(bob.addr);
        uint64 held = _wallet(address(fund));
        assertLe(positions, held); // the gap is exit cost waiting to be credited, plus dust
        assertLe(plaintextOf(fund.liquid()), held);
        assertEq(_wallet(alice.addr) + _wallet(bob.addr) + held, 2_000_000 * USD);
        assertTrue(decryptPublic(fund.epochOf(1).solvent));
    }

    function _depositThree(uint64 amount) internal {
        _move(alice.addr, amount, 0);
        resetHCU();
        _move(bob.addr, amount, 0);
        resetHCU();
        _move(carol.addr, amount, 0);
        resetHCU();
    }

    function _settleThree() internal {
        resetHCU();
        fund.settle(alice.addr);
        fund.settle(bob.addr);
        fund.settle(carol.addr);
        resetHCU();
    }

    function _shapeOfMove(address who, uint64 deposit, uint64 redeem) internal returns (bytes32 shape) {
        resetHCU();
        vm.recordLogs();
        _move(who, deposit, redeem);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i = 0; i < logs.length; i++) {
            shape = keccak256(abi.encode(shape, logs[i].emitter, logs[i].topics[0], logs[i].data.length));
        }
    }

    function _report(string memory label, FhevmHCUMeter memory m) internal {
        emit log_named_uint(string.concat(label, " total"), m.transaction);
        emit log_named_uint(string.concat(label, " depth"), m.maxHandle);
        // The network allows 20M and 5M. A seal that reverts would freeze exits, so stop well before that.
        assertLe(m.transaction, 18_500_000);
        assertLe(m.maxHandle, 4_000_000);
    }
}
