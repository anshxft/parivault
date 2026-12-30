// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";

/// Attacks that try to read somebody else's encrypted amount from the attacker's own results.
contract LeaksTest is Base {
    address eve = makeAddr("eve");

    /// Eve tries deposits from large to small and watches which are accepted. If acceptance depends on a
    /// live secret total, the accepted amounts spell out that total in binary.
    function _acceptedWhenAliceHolds(uint64 secret) private returns (uint64 accepted) {
        _move(alice.addr, secret, 0);
        resetHCU();
        _enrol(eve);
        token.mint(eve, fund.CAPACITY());
        for (uint256 bit = 51; bit > 0; bit--) {
            _move(eve, uint64(1) << uint64(bit - 1), 0);
            resetHCU();
        }
        accepted = _position(eve);
    }

    function test_depositLimitDoesNotRevealOtherDeposits() public {
        uint256 start = vm.snapshotState();
        uint64 first = _acceptedWhenAliceHolds(250 * USD);
        vm.revertToState(start);
        uint64 second = _acceptedWhenAliceHolds(777 * USD);
        emit log_named_uint("alice's deposit as read by eve, run 1", fund.CAPACITY() - first);
        emit log_named_uint("alice's deposit as read by eve, run 2", fund.CAPACITY() - second);
        assertEq(first, second, "eve can tell the two deposits apart");
    }

    /// Two helpful blank moves lift the wallet count to three, but the round's total is still one person's amount.
    function test_blankMovesDoNotExposeALoneLeaver() public {
        _roundWith(500 * USD, 10 * USD, 50 * USD, 10 * USD); // a busy round must not count toward the next one
        assertEq(this.decryptAs(fund.epochOf(0).requested, manager.key), 30 * USD);
        _roundWith(0, 77 * USD, 0, 0);
        assertEq(fund.epochOf(1).crowd, CROWD);
        assertEq(this.decryptAs(fund.epochOf(1).requested, manager.key), 0);
        assertEq(this.decryptAs(fund.epochOf(1).paid, manager.key), 0);
        vm.warp(block.timestamp + DELAY);
        fund.disclose(1);
        assertEq(this.decryptOpen(fund.epochOf(1).requested), 0);
        assertEq(this.decryptOpen(fund.epochOf(1).paid), 0);
        assertEq(this.decryptAs(fund.epochOf(1).liquidAfter, manager.key), 0);
    }

    /// The same trick against a deposit: the manager compares the liquid balance before and after.
    function test_blankMovesDoNotExposeALoneDepositToTheManager() public {
        _roundWith(500 * USD, 0, 0, 0);
        assertEq(this.decryptAs(fund.epochOf(0).liquidAfter, manager.key), 0);
    }

    /// One round with alice's move and a small real or blank move from bob and carol.
    function _roundWith(uint64 aliceIn, uint64 aliceOut, uint64 othersIn, uint64 othersOut) private {
        _move(alice.addr, aliceIn, aliceOut);
        resetHCU();
        _move(bob.addr, othersIn, othersOut);
        resetHCU();
        _move(carol.addr, othersIn, othersOut);
        resetHCU();
        _seal();
        resetHCU();
    }

    /// Known limit, kept as a test so the documentation stays honest: with almost nobody else in the round,
    /// a large holder who forces a shortage can estimate a lone deposit from their own payout.
    function test_knownLimit_quietRoundRevealsALoneDepositToALargeHolder() public {
        _move(eve_(), 10_000 * USD, 0);
        resetHCU();
        _seal();
        resetHCU();
        _lock(8_000 * USD); // 2,000 stays liquid
        resetHCU();
        _move(alice.addr, 500 * USD, 0);
        resetHCU();
        _move(eve, 0, 10_000 * USD);
        resetHCU();
        _seal();
        resetHCU();
        uint64 before = _wallet(eve);
        fund.settle(eve);
        uint64 paid = _wallet(eve) - before;
        emit log_named_uint("eve's payout: 2,000 known + alice's 500, less the exit cost", paid);
        assertGt(paid, 2_400 * USD);
        assertLt(paid, 2_500 * USD);
    }

    /// Known limit. The cash left after a close is a running balance, but only the wallets that deposited in that
    /// round are counted before the council may read it. Three deposits of one unit open it, and with it what an
    /// earlier quiet round had hidden. See docs/THREAT_MODEL.md.
    function test_knownLimit_councilReadsAnOldLoneDepositWithThreeTinyOnes() public {
        _move(alice.addr, 777 * USD, 0);
        resetHCU();
        _seal();
        resetHCU();
        assertEq(_cashSeenByTheManager(0), 0, "the round of the deposit gives nothing away");
        assertEq(_openTheCash(1), 777 * USD + 3);
    }

    /// The same for a withdrawal: a reading before and one after give the payout that both totals hid.
    function test_knownLimit_councilReadsALonePayoutBetweenTwoReadings() public {
        _move(alice.addr, 777 * USD, 0);
        resetHCU();
        _seal();
        resetHCU();
        uint64 before = _openTheCash(1);
        _move(alice.addr, 0, 77 * USD);
        resetHCU();
        uint64 afterwards = _openTheCash(2);
        assertEq(this.decryptAs(fund.epochOf(2).paid, manager.key), 0, "the total itself stays hidden");
        assertEq(before + 3 - afterwards, 77 * USD);
    }

    /// And for a lock: nobody may read what was locked, but the council can work it out in quiet rounds.
    function test_knownLimit_councilWorksOutWhatWasLockedFromTwoReadings() public {
        _move(alice.addr, 777 * USD, 0);
        resetHCU();
        _seal();
        resetHCU();
        uint256 id = _announce(300 * USD);
        resetHCU();
        _seal();
        resetHCU();
        uint64 before = _openTheCash(2);
        fund.startTranche(id);
        resetHCU();
        uint64 afterwards = _openTheCash(3);
        assertEq(before + 3 - afterwards, 300 * USD);
    }

    /// Publishing a round opens what was requested and paid. The cash left stays with the council.
    function test_theCashLeftIsNeverPublished() public {
        _roundWith(500 * USD, 10 * USD, 50 * USD, 10 * USD);
        vm.warp(block.timestamp + DELAY);
        fund.disclose(0);
        assertEq(this.decryptOpen(fund.epochOf(0).requested), 30 * USD);
        euint64 cash = fund.epochOf(0).liquidAfter;
        vm.expectRevert();
        this.decryptOpen(cash);
        vm.expectRevert();
        this.decryptAs(cash, alice.key);
    }

    function _cashSeenByTheManager(uint64 round) private returns (uint64) {
        return this.decryptAs(fund.epochOf(round).liquidAfter, manager.key);
    }

    /// Three wallets deposit one unit each, and the round closes.
    function _openTheCash(uint64 round) private returns (uint64) {
        address[3] memory dust = [makeAddr("dust1"), makeAddr("dust2"), makeAddr("dust3")];
        for (uint256 i = 0; i < 3; i++) {
            _enrol(dust[i]);
            _move(dust[i], 1, 0);
            resetHCU();
        }
        _seal();
        resetHCU();
        return _cashSeenByTheManager(round);
    }

    function eve_() private returns (address) {
        _enrol(eve);
        return eve;
    }
}
