// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";

/// What a run is worth to the people in it, over several epochs.
contract RunIncentivesTest is Base {
    uint64 constant START = 1_000_000 * USD;
    uint256 constant OWED_SLOT = 7; // forge inspect Parivault storage

    function setUp() public override {
        super.setUp();
        disableHCULimits(); // many user transactions share one forge transaction; Parivault.t.sol checks cost
    }

    /// Bob learns of a shortage from a one-dollar probe, then runs. Alice does nothing.
    function test_proberWhoRunsEndsBehind_tenPercentLiquid() public {
        _probeThenRun(2_700 * USD);
        assertGt(_wallet(alice.addr), START);
        assertLt(_wallet(bob.addr), START);
    }

    function test_proberWhoRunsEndsBehind_halfLiquid() public {
        _probeThenRun(2_500 * USD); // 500 liquid against 1,001 requested
        assertGt(_wallet(alice.addr), START);
        assertLt(_wallet(bob.addr), _wallet(alice.addr));
        assertLt(_wallet(carol.addr), START);
    }

    /// Outside 0.8% to 99.2% the cost rounds to zero: running gains nothing over staying, and costs nothing.
    function test_noExitCostAtTheExtremes() public {
        _probeThenRun(2_998 * USD);
        assertApproxEqAbs(_wallet(bob.addr), _wallet(alice.addr), 10);
        assertLe(_wallet(bob.addr), START);
    }

    function test_calmExitCostsNothing() public {
        _depositAll(1_000 * USD);
        _seal();
        _move(bob.addr, 0, type(uint64).max);
        _seal();
        fund.settle(bob.addr);
        assertEq(_wallet(bob.addr), START);
    }

    /// Known property: costs are credited one seal late, so a deposit made in between shares them.
    function test_depositDuringAShortageSharesTheNextCredit() public {
        _shortFund();
        _move(bob.addr, 0, type(uint64).max);
        _seal(); // bob pays the cost
        address dan = makeAddr("dan");
        _enrol(dan);
        _move(dan, 1_000 * USD, 0);
        _seal(); // the cost is credited
        _move(dan, 0, 0);
        assertGt(_position(dan), 1_000 * USD);
        assertLe(_position(dan), 1_000 * USD + 1_000 * USD / 64);
    }

    /// Settling must hand over credits earned while a request was waiting, not lose them.
    function test_settleKeepsPendingCredit() public {
        _shortFund();
        _move(bob.addr, 0, type(uint64).max);
        _seal();
        _move(alice.addr, 0, 1 * USD);
        _seal(); // credits alice, whose request is now sealed
        fund.settle(alice.addr);
        assertGt(_position(alice.addr) + _wallet(alice.addr), START);
    }

    /// Money deposited after the shortage was paid for must not collect credits from earlier seals.
    function test_lateDepositGetsNoPastCredit() public {
        _shortFund();
        _move(bob.addr, 0, type(uint64).max);
        _seal();
        _seal(); // credits alice and carol
        address dan = makeAddr("dan");
        _enrol(dan);
        _move(dan, 1_000 * USD, 0);
        assertEq(_position(dan), 1_000 * USD);
        _move(dan, 0, 0);
        assertEq(_position(dan), 1_000 * USD);
    }

    /// The fund books credits seal by seal, but a holder who was away collects them in one step, which
    /// rounds differently. The booked debt must still cover every position to the last unit.
    function test_debtCoversCreditsCollectedAfterManySeals() public {
        _move(alice.addr, 6_463, 0); // 63 mod 64: loses the largest fraction at every seal
        _move(bob.addr, 4_096 * USD, 0);
        _seal();
        _lock(2_048 * USD);
        _move(bob.addr, 0, 4_096 * USD);
        for (uint256 i = 0; i < 5; i++) {
            _seal();
        }
        fund.settle(bob.addr);
        _move(alice.addr, 0, 0);
        assertGt(_position(alice.addr), 6_463);

        euint64 owed = euint64.wrap(vm.load(address(fund), bytes32(OWED_SLOT)));
        assertGe(plaintextOf(owed), _position(alice.addr) + _position(bob.addr));
    }

    /// Random users for several epochs with random locking. Every seal must prove solvent, and at the end
    /// everyone must be able to leave with nothing stuck.
    /// forge-config: default.fuzz.runs = 12
    function testFuzz_everyoneCanAlwaysLeave(uint256 seed) public {
        address[3] memory who = [alice.addr, bob.addr, carol.addr];
        _depositAll(uint64(bound(uint256(keccak256(abi.encode(seed, "d"))), 1, 400_000 * USD)));
        for (uint256 e = 0; e < 5; e++) {
            for (uint256 i = 0; i < 3; i++) {
                uint256 r = uint256(keccak256(abi.encode(seed, e, i)));
                if (r % 4 == 0) continue; // absent this epoch, so credits pile up unseen
                uint64 deposit = r % 3 == 0 ? uint64((r >> 8) % (100_000 * USD)) : 0;
                uint64 redeem = r % 2 == 0 ? uint64((r >> 72) % (500_000 * USD)) : 0;
                _move(who[i], deposit, redeem);
            }
            _seal();
            assertTrue(decryptPublic(fund.epochOf(uint64(e)).solvent));
            _lock(uint64(uint256(keccak256(abi.encode(seed, e, "l"))) % (600_000 * USD)));
        }
        _unwind();

        uint64 held = _wallet(address(fund));
        uint64 outside = _wallet(alice.addr) + _wallet(bob.addr) + _wallet(carol.addr);
        assertEq(held + outside, 3 * START);
        for (uint256 i = 0; i < 3; i++) {
            assertEq(_position(who[i]), 0);
            assertEq(plaintextOf(fund.holderOf(who[i]).requested), 0);
        }
        // Whatever remains is uncredited exit cost: at most 3.125% of what was ever requested.
        assertLt(held, START / 10);
    }

    function _depositAll(uint64 amount) internal {
        _move(alice.addr, amount, 0);
        _move(bob.addr, amount, 0);
        _move(carol.addr, amount, 0);
    }

    function _shortFund() internal {
        _shortFund(2_700 * USD);
    }

    function _shortFund(uint64 locked) internal {
        _depositAll(1_000 * USD);
        _seal();
        _lock(locked);
    }

    function _probeThenRun(uint64 locked) internal {
        _shortFund(locked);
        _move(bob.addr, 0, 1 * USD); // the probe
        _move(carol.addr, 0, 1_000 * USD);
        _seal();
        _move(bob.addr, 0, type(uint64).max); // the run
        _seal();
        _unwind();
    }

    /// Returns every tranche, lets credits land, then everyone leaves.
    function _unwind() internal {
        vm.warp(block.timestamp + TERM);
        for (uint256 i = 0; i < fund.trancheCount(); i++) {
            fund.returnTranche(i);
        }
        _seal();
        _move(alice.addr, 0, 0);
        _move(bob.addr, 0, 0);
        _move(carol.addr, 0, 0);
        _seal();
        _move(alice.addr, 0, type(uint64).max);
        _move(bob.addr, 0, type(uint64).max);
        _move(carol.addr, 0, type(uint64).max);
        _seal();
        _move(alice.addr, 0, 0);
        _move(bob.addr, 0, 0);
        _move(carol.addr, 0, 0);
    }
}
