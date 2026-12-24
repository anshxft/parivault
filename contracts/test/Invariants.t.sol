// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

/// Calls the fund in any order Foundry likes, at any time, and checks the books after every call.
contract InvariantsTest is Base {
    uint256 constant REQUESTED_SLOT = 2; // forge inspect Parivault storage
    uint256 constant ACTIVE_SLOT = 4;
    uint256 constant SURPLUS_SLOT = 5;
    uint256 constant OWED_SLOT = 7;
    uint64 constant START = 1_000_000 * USD;
    uint64 constant YIELD = 300_000 * USD;
    uint256 constant PEOPLE = 4;

    address[] who;

    function setUp() public override {
        super.setUp();
        disableHCULimits();
        fund = new Parivault(token, manager.addr, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 64);
        for (uint256 i = 0; i < PEOPLE; i++) {
            who.push(makeAddr(string.concat("person", vm.toString(i))));
            _enrol(who[i]);
            _move(who[i], uint64(5_000 * (i + 1)) * USD, 0);
        }
        _fundYield(YIELD);
        targetContract(address(this));
        bytes4[] memory calls = new bytes4[](7);
        calls[0] = this.doMove.selector;
        calls[1] = this.doRun.selector;
        calls[2] = this.doSeal.selector;
        calls[3] = this.doSettle.selector;
        calls[4] = this.doAnnounce.selector;
        calls[5] = this.doTranches.selector;
        calls[6] = this.doWait.selector;
        targetSelector(FuzzSelector(address(this), calls));
    }

    function doMove(uint256 i, uint64 deposit, uint64 withdraw) public {
        if (_over()) return;
        _move(who[i % PEOPLE], deposit % (150_000 * USD), withdraw % (50_000 * USD));
    }

    function doRun(uint256 from) public {
        if (_over()) return;
        for (uint256 i = 0; i < 3; i++) {
            _move(who[(from % PEOPLE + i) % PEOPLE], 0, type(uint64).max);
        }
    }

    function doSeal() public {
        vm.warp(block.timestamp + EPOCH);
        fund.seal();
        Parivault.Epoch memory e = fund.epochOf(fund.currentEpoch() - 1);
        assertTrue(decryptPublic(e.solvent), "says it is short");
    }

    /// Pays somebody, checks the amount against their request, and checks that it cannot happen twice.
    function doSettle(uint256 i) public {
        address holder = who[i % PEOPLE];
        Parivault.Holder memory h = fund.holderOf(holder);
        if (euint64.unwrap(h.requested) == 0 || h.requestEpoch >= fund.currentEpoch()) return;
        uint64 request = plaintextOf(h.requested);
        uint256 ratio = plaintextOf(fund.epochOf(h.requestEpoch).payRatio);
        uint64 before = _wallet(holder);
        fund.settle(holder);
        assertEq(_wallet(holder) - before, uint256(request) * ratio / 4096, "not the common ratio");
        vm.expectRevert(Parivault.NothingToSettle.selector);
        fund.settle(holder);
    }

    function doAnnounce(uint64 amount) public {
        _announce(amount % (60_000 * USD));
    }

    function doTranches() public {
        for (uint256 id = 0; id < fund.trancheCount(); id++) {
            Parivault.Tranche memory t = fund.trancheOf(id);
            if (_canStart(t)) {
                fund.startTranche(id);
            } else if (t.unlocksAt != 0 && !t.returned && block.timestamp >= t.unlocksAt) {
                fund.returnTranche(id);
            }
        }
    }

    function _canStart(Parivault.Tranche memory t) private view returns (bool) {
        uint64 epoch = fund.currentEpoch();
        return t.unlocksAt == 0 && t.announcedIn + 2 == epoch
            && block.timestamp < fund.epochOf(t.announcedIn).sealedAt + 4 * fund.epochLength();
    }

    function doWait(uint256 time) public {
        vm.warp(block.timestamp + time % 2 days);
    }

    /// Everything the fund holds is spoken for, and nothing is spoken for that it does not hold.
    /// forge-config: default.invariant.runs = 12
    /// forge-config: default.invariant.depth = 60
    /// forge-config: default.invariant.fail-on-revert = true
    function invariant_theBooksBalance() public {
        uint256 held = _wallet(address(fund));
        uint256 owed = _stored(OWED_SLOT);
        uint256 setAside = fund.yieldFunded() - fund.yieldCommitted();
        assertGe(held, owed + _stored(SURPLUS_SLOT) + setAside, "owes more than it holds");

        uint256 inWallets;
        uint256 claims; // positions as they stand, open requests, and what closed requests are still worth
        uint256 open;
        for (uint256 i = 0; i < PEOPLE; i++) {
            inWallets += _wallet(who[i]);
            Parivault.Holder memory h = fund.holderOf(who[i]);
            claims += plaintextOf(h.position);
            if (euint64.unwrap(h.requested) == 0) continue;
            uint256 request = plaintextOf(h.requested);
            if (h.requestEpoch == fund.currentEpoch()) {
                claims += request;
                open += request;
            } else {
                Parivault.Epoch memory e = fund.epochOf(h.requestEpoch);
                claims += request * plaintextOf(e.payRatio) / 4096;
                claims += request * (4096 - uint256(plaintextOf(e.fillRatio))) / 4096;
            }
        }
        assertEq(inWallets + held, PEOPLE * uint256(START) + YIELD, "tokens appeared or vanished");
        assertLe(claims, owed, "people are owed more than the books say");
        assertEq(open, _stored(REQUESTED_SLOT), "open requests do not add up");

        uint256 inCash = plaintextOf(fund.liquid());
        for (uint256 id = 0; id < fund.trancheCount(); id++) {
            Parivault.Tranche memory t = fund.trancheOf(id);
            if (t.unlocksAt != 0 && !t.returned) inCash += plaintextOf(t.amount);
        }
        assertLe(inCash + setAside, held, "cash and locks exceed the tokens");
    }

    /// However the calls above went, once the locks are back everybody gets out in one round, in full and without waiting.
    function afterInvariant() public {
        vm.warp(block.timestamp + 10 * TERM);
        for (uint256 id = 0; id < fund.trancheCount(); id++) {
            Parivault.Tranche memory t = fund.trancheOf(id);
            if (t.unlocksAt != 0 && !t.returned) fund.returnTranche(id);
        }
        if (_over()) fund.seal();
        for (uint256 i = 0; i < PEOPLE; i++) {
            _move(who[i], 0, type(uint64).max);
        }
        _seal();
        uint256 last = fund.currentEpoch() - 1;
        assertEq(plaintextOf(fund.epochOf(uint64(last)).fillRatio), 4096, "somebody has to wait");
        for (uint256 i = 0; i < PEOPLE; i++) {
            uint64 request = plaintextOf(fund.holderOf(who[i]).requested);
            uint64 before = _wallet(who[i]);
            fund.settle(who[i]);
            assertEq(_wallet(who[i]) - before, request, "not paid in full");
        }
        invariant_theBooksBalance();
    }

    /// The order in which people collect must not change what anybody gets.
    function test_collectingOrderDoesNotMatter() public {
        _lock(45_000 * USD);
        for (uint256 i = 0; i < PEOPLE; i++) {
            _move(who[i], 0, type(uint64).max);
        }
        _seal();
        uint256 start = vm.snapshotState();
        for (uint256 i = 0; i < PEOPLE; i++) {
            fund.settle(who[i]);
        }
        uint64[] memory first = _everything();
        vm.revertToState(start);
        for (uint256 i = PEOPLE; i > 0; i--) {
            fund.settle(who[i - 1]);
        }
        uint64[] memory second = _everything();
        for (uint256 i = 0; i < first.length; i++) {
            assertEq(first[i], second[i]);
        }
    }

    /// Nor must the order in which they ask.
    function test_askingOrderDoesNotMatter() public {
        _lock(45_000 * USD);
        uint256 start = vm.snapshotState();
        for (uint256 i = 0; i < PEOPLE; i++) {
            _move(who[i], 0, type(uint64).max);
        }
        _seal();
        for (uint256 i = 0; i < PEOPLE; i++) {
            fund.settle(who[i]);
        }
        uint64[] memory first = _everything();
        vm.revertToState(start);
        for (uint256 i = PEOPLE; i > 0; i--) {
            _move(who[i - 1], 0, type(uint64).max);
        }
        _seal();
        for (uint256 i = 0; i < PEOPLE; i++) {
            fund.settle(who[i]);
        }
        uint64[] memory second = _everything();
        for (uint256 i = 0; i < first.length; i++) {
            assertEq(first[i], second[i]);
        }
    }

    function _everything() private returns (uint64[] memory all) {
        all = new uint64[](2 * PEOPLE);
        for (uint256 i = 0; i < PEOPLE; i++) {
            all[2 * i] = _wallet(who[i]);
            all[2 * i + 1] = _position(who[i]);
        }
    }

    /// A round with moves whose time is up accepts no more of them.
    function _over() private view returns (bool) {
        return fund.currentMoves() > 0 && block.timestamp >= fund.epochStartedAt() + EPOCH;
    }

    function _stored(uint256 slot) private returns (uint256) {
        return plaintextOf(euint64.wrap(vm.load(address(fund), bytes32(slot))));
    }
}
