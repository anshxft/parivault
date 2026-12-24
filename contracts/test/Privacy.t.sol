// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

contract PrivacyTest is Base {
    function test_holderReadsOwnPositionAndOthersCannot() public {
        _move(alice.addr, 100 * USD, 0);
        Parivault.Holder memory h = fund.holderOf(alice.addr);
        assertEq(this.decryptAs(h.position, alice.key), 100 * USD);
        vm.expectRevert();
        this.decryptAs(h.position, bob.key);
        vm.expectRevert();
        this.decryptAs(h.position, manager.key);
    }

    /// Regression: a live reading would reveal each deposit as the difference between two balances.
    function test_managerCannotReadLiveLiquidity() public {
        _move(alice.addr, 100 * USD, 0);
        _assertHidden(fund.liquid(), manager.key);
    }

    function test_managerReadsTotalsOnlyWithACrowd() public {
        _move(alice.addr, 100 * USD, 40 * USD);
        _seal();
        assertEq(this.decryptAs(fund.epochOf(0).requested, manager.key), 0);

        resetHCU();
        _threeRedeem();
        assertEq(this.decryptAs(fund.epochOf(1).requested, manager.key), 30 * USD);
        assertEq(this.decryptAs(fund.epochOf(1).paid, manager.key), 30 * USD);
        assertEq(this.decryptAs(fund.epochOf(1).liquidAfter, manager.key), 330 * USD);
    }

    function test_disclosureOpensOnlyAfterDelay() public {
        _threeRedeem();
        vm.expectRevert();
        fund.disclose(0);
        _assertHiddenOpen(fund.epochOf(0).requested);

        vm.warp(block.timestamp + DELAY);
        fund.disclose(0);
        assertEq(this.decryptOpen(fund.epochOf(0).requested), 30 * USD);

        vm.expectRevert(Parivault.AlreadyDone.selector);
        fund.disclose(0);
    }

    function test_smallCrowdIsNeverDisclosed() public {
        _move(alice.addr, 100 * USD, 40 * USD);
        _move(alice.addr, 0, 0); // the same wallet twice still counts once
        _seal();
        vm.warp(block.timestamp + DELAY);
        vm.expectRevert(abi.encodeWithSelector(Parivault.CrowdTooSmall.selector, 1, CROWD));
        fund.disclose(0);
    }

    function test_onlyTheHolderReadsTheRequestAndThePayout() public {
        _threeRedeem();
        euint64 paid = fund.holderOf(alice.addr).lastFill;
        assertEq(euint64.unwrap(paid), 0);
        fund.settle(alice.addr);
        paid = fund.holderOf(alice.addr).lastFill;
        assertEq(this.decryptAs(paid, alice.key), 10 * USD);
        _move(alice.addr, 0, 7 * USD);
        euint64 requested = fund.holderOf(alice.addr).requested;
        assertEq(this.decryptAs(requested, alice.key), 7 * USD);
        uint256[2] memory others = [bob.key, manager.key];
        for (uint256 i = 0; i < 2; i++) {
            _assertHidden(paid, others[i]);
            _assertHidden(requested, others[i]);
        }
        _assertHiddenOpen(paid);
        _assertHiddenOpen(requested);
    }

    function test_nobodyReadsTheRatio() public {
        _threeRedeem();
        _assertHidden(fund.epochOf(0).fillRatio, manager.key);
        _assertHiddenOpen(fund.epochOf(0).fillRatio);
        _assertHidden(fund.epochOf(0).payRatio, manager.key);
        _assertHiddenOpen(fund.epochOf(0).payRatio);
    }

    /// Regression: locking "everything" between two deposits used to copy the live balance into the
    /// tranche, which gave the manager the first deposit exactly.
    function test_managerCannotIsolateADepositByLocking() public {
        _threeRedeem(); // leaves 270 liquid, which the manager may already read
        uint256 id = _announce(type(uint64).max);
        resetHCU();
        _seal();
        resetHCU();
        _seal();
        _move(alice.addr, 123 * USD, 0);
        resetHCU();
        fund.startTranche(id);
        assertEq(plaintextOf(fund.trancheOf(id).amount), 270 * USD);
        _assertHidden(fund.trancheOf(id).amount, manager.key);
    }

    function test_lockAfterASmallCrowdStaysHidden() public {
        _move(alice.addr, 123 * USD, 0);
        _seal();
        resetHCU();
        uint256 id = _lock(type(uint64).max);
        _assertHidden(fund.trancheOf(id).amount, manager.key);
    }

    /// The handle is read before expectRevert, so only the decryption itself can satisfy it.
    function _assertHidden(euint64 handle, uint256 key) internal {
        assertTrue(euint64.unwrap(handle) != 0);
        vm.expectRevert();
        this.decryptAs(handle, key);
    }

    function _assertHiddenOpen(euint64 handle) internal {
        assertTrue(euint64.unwrap(handle) != 0);
        vm.expectRevert();
        this.decryptOpen(handle);
    }

    function _threeRedeem() internal {
        _move(alice.addr, 100 * USD, 10 * USD);
        resetHCU();
        _move(bob.addr, 100 * USD, 10 * USD);
        resetHCU();
        _move(carol.addr, 100 * USD, 10 * USD);
        resetHCU();
        _seal();
        resetHCU();
    }
}
