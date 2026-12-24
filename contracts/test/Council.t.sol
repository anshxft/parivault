// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Council} from "../src/Council.sol";
import {Parivault} from "../src/Parivault.sol";

/// The fund with three people as its manager instead of one wallet.
contract CouncilTest is Base {
    Council council;
    Account ann;
    Account ben;
    Account cat;

    function setUp() public override {
        super.setUp();
        ann = makeAccount("ann");
        ben = makeAccount("ben");
        cat = makeAccount("cat");
        // As in script/Deploy.s.sol: the fund names the address its council is about to get.
        address next = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 1);
        fund = new Parivault(token, next, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 0);
        council = new Council(fund, [ann.addr, ben.addr, cat.addr]);
        address[3] memory who = [alice.addr, bob.addr, carol.addr];
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(who[i]);
            token.setOperator(address(fund), type(uint48).max);
            _move(who[i], 100 * USD, 10 * USD);
            resetHCU();
        }
        _seal();
        resetHCU();
    }

    function test_twoMembersLockMoney() public {
        uint256 id = _propose(ann.addr, 200 * USD);
        assertEq(fund.trancheCount(), 0);
        vm.prank(ben.addr);
        uint256 tranche = council.approveLock(id);
        assertEq(plaintextOf(fund.liquid()), 270 * USD); // only announced so far
        _seal();
        _seal();
        fund.startTranche(tranche);
        assertEq(plaintextOf(fund.trancheOf(tranche).amount), 200 * USD);
        assertEq(plaintextOf(fund.liquid()), 70 * USD);
    }

    function test_oneMemberCannotLockAlone() public {
        uint256 id = _propose(ann.addr, 200 * USD);
        vm.prank(ann.addr);
        vm.expectRevert(Council.NeedsSecondMember.selector);
        council.approveLock(id);
    }

    function test_aProposalWorksOnceAndNotForever() public {
        uint256 id = _propose(ann.addr, 20 * USD);
        uint256 old = _propose(ann.addr, 20 * USD);
        vm.startPrank(ben.addr);
        council.approveLock(id);
        vm.expectRevert(Council.AlreadyDone.selector);
        council.approveLock(id);
        vm.warp(block.timestamp + council.PROPOSAL_LIFE());
        vm.expectRevert(Council.Expired.selector);
        council.approveLock(old);
    }

    function test_outsidersCannotProposeOrApprove() public {
        uint256 id = _propose(ann.addr, 200 * USD);
        vm.startPrank(alice.addr);
        vm.expectRevert(Council.NotMember.selector);
        council.approveLock(id);
        vm.expectRevert(Council.NotMember.selector);
        council.proposeLock(externalEuint64.wrap(0), "");
    }

    function test_membersCannotGoAroundTheCouncil() public {
        vm.prank(ann.addr);
        vm.expectRevert(Parivault.NotManager.selector);
        fund.announceTranche(euint64.wrap(0));
    }

    /// The second member approves a number they have read, and nobody else sees it.
    function test_onlyMembersReadAProposal() public {
        euint64 amount = council.proposalOf(_propose(ann.addr, 200 * USD)).amount;
        assertEq(this.decryptFrom(amount, address(council), ben.key), 200 * USD);
        assertEq(this.decryptFrom(amount, address(council), cat.key), 200 * USD);
        vm.expectRevert();
        this.decryptFrom(amount, address(council), alice.key);
    }

    function test_membersReadTotalsOnlyOnceShared() public {
        euint64 requested = fund.epochOf(0).requested;
        vm.expectRevert();
        this.decryptAs(requested, ann.key);
        council.shareTotals(0);
        assertEq(this.decryptAs(requested, ann.key), 30 * USD);
        assertEq(this.decryptAs(fund.epochOf(0).paid, ben.key), 30 * USD);
        assertEq(this.decryptAs(fund.epochOf(0).liquidAfter, cat.key), 270 * USD);
        vm.expectRevert();
        this.decryptAs(requested, alice.key);
        vm.expectRevert(Council.AlreadyDone.selector);
        council.shareTotals(0);
        vm.expectRevert(Council.EpochNotSealed.selector);
        council.shareTotals(1);
    }

    /// The council learns nothing a single manager could not: small crowds and live balances stay hidden.
    function test_membersCannotReadSmallCrowdsLiveCashOrLockedAmounts() public {
        _move(alice.addr, 123 * USD, 0);
        euint64 live = fund.liquid();
        vm.expectRevert();
        this.decryptAs(live, ann.key);
        resetHCU();
        _seal();
        council.shareTotals(1);
        assertEq(this.decryptAs(fund.epochOf(1).liquidAfter, ann.key), 0);
        uint256 id = _propose(ann.addr, type(uint64).max);
        vm.prank(ben.addr);
        uint256 tranche = council.approveLock(id);
        resetHCU();
        _seal();
        resetHCU();
        _seal();
        resetHCU();
        fund.startTranche(tranche);
        euint64 locked = fund.trancheOf(tranche).amount;
        vm.expectRevert();
        this.decryptAs(locked, ann.key);
    }

    /// A manager contract may only lock an amount it was given, so it cannot probe a holder's position.
    function test_managerCannotPassInSomeoneElsesNumber() public {
        euint64 position = fund.holderOf(alice.addr).position;
        vm.prank(address(council));
        vm.expectRevert(Parivault.NotYourAmount.selector);
        fund.announceTranche(position);
    }

    function test_councilNeedsItsOwnFund() public {
        vm.expectRevert(Council.NotThisCouncil.selector);
        this.createCouncil(fund, [ann.addr, ben.addr, cat.addr]);
    }

    function test_councilNeedsThreeDifferentPeople() public {
        vm.expectRevert(Council.BadMembers.selector);
        this.createPair([ann.addr, ann.addr, cat.addr]);
        vm.expectRevert(Council.BadMembers.selector);
        this.createPair([ann.addr, ben.addr, address(0)]);
        assertTrue(this.createPair([ann.addr, ben.addr, cat.addr]).isMember(cat.addr));
    }

    // These are calls of their own because `expectRevert` before a bare `new` ends the test there and lets it pass.
    function createCouncil(Parivault for_, address[3] memory who) external returns (Council) {
        return new Council(for_, who);
    }

    function createPair(address[3] memory who) external returns (Council) {
        address next = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 1);
        return new Council(new Parivault(token, next, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 0), who);
    }

    function _propose(address who, uint64 amount) private returns (uint256) {
        (externalEuint64 x, bytes memory proof) = encryptUint64(amount, address(council), who);
        vm.prank(who);
        return council.proposeLock(x, proof);
    }

    function decryptFrom(euint64 handle, address holder, uint256 key) external returns (uint64) {
        return decrypt(handle, holder, key);
    }
}
