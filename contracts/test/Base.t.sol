// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Parivault} from "../src/Parivault.sol";
import {TestCUSD, TestUSD} from "./mocks/TestCUSD.sol";

abstract contract Base is TestFhevm {
    uint64 constant USD = 1e6;
    uint64 constant EPOCH = 10 minutes;
    uint64 constant DELAY = 1 days;
    uint64 constant TERM = 3 days;
    uint32 constant CROWD = 3;
    uint32 constant YIELD_BPS = 50_000; // 500% a year, so that a few days of interest show up

    TestCUSD token;
    Parivault fund;
    Account manager;
    Account alice;
    Account bob;
    Account carol;

    function setUp() public virtual override {
        super.setUp();
        manager = makeAccount("manager");
        alice = makeAccount("alice");
        bob = makeAccount("bob");
        carol = makeAccount("carol");
        token = new TestCUSD();
        fund = new Parivault(token, manager.addr, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 0);
        _enrol(alice.addr);
        _enrol(bob.addr);
        _enrol(carol.addr);
    }

    function _enrol(address who) internal {
        token.mint(who, 1_000_000 * USD);
        vm.prank(who);
        token.setOperator(address(fund), type(uint48).max);
    }

    function _move(address who, uint64 deposit, uint64 redeem) internal {
        EncryptedInput memory e = encryptValues(tvUint64(deposit), tvUint64(redeem), address(fund), who);
        vm.prank(who);
        fund.move(externalEuint64.wrap(e._h[0]), externalEuint64.wrap(e._h[1]), e._ip);
    }

    function _announce(uint64 amount) internal returns (uint256) {
        (externalEuint64 x, bytes memory proof) = encryptUint64(amount, address(fund), manager.addr);
        vm.prank(manager.addr);
        return fund.announceTranche(x, proof);
    }

    /// Announces, closes two epochs and starts the tranche in the one after.
    function _lock(uint64 amount) internal returns (uint256 id) {
        id = _announce(amount);
        resetHCU();
        _seal();
        resetHCU();
        _seal();
        resetHCU();
        fund.startTranche(id);
        resetHCU();
    }

    function _fundYield(uint64 amount) internal {
        TestUSD usd = TestUSD(token.underlying());
        usd.mint(address(this), amount);
        usd.approve(address(fund), amount);
        fund.fundYield(amount);
    }

    function _seal() internal {
        vm.warp(block.timestamp + EPOCH);
        fund.seal();
    }

    function _wallet(address who) internal returns (uint64) {
        return plaintextOf(token.confidentialBalanceOf(who));
    }

    function _position(address who) internal returns (uint64) {
        return plaintextOf(fund.holderOf(who).position);
    }

    function decryptAs(euint64 handle, uint256 key) external returns (uint64) {
        return decrypt(handle, address(fund), key);
    }

    function decryptOpen(euint64 handle) external returns (uint64) {
        return decryptPublic(handle);
    }
}
