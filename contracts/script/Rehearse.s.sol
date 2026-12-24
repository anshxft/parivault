// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import * as host from "@fhevm/forge/_host/_internal/LocalHostAddresses.sol";
import {externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {Parivault} from "../src/Parivault.sol";
import {TestCUSD} from "../test/mocks/TestCUSD.sol";

/// Steps of a full shortage on a local anvil node. The keeper runs between them: see keeper/test/rehearsal.test.ts.
/// Signs with anvil's published keys, so it refuses any other chain.
contract Rehearse is TestFhevm {
    uint64 internal constant USD = 1e6;
    string internal constant ANVIL_WORDS = "test test test test test test test test test test test junk";

    function setUp() public override {}

    modifier onLocalNode() {
        fhevm.createSelectFork(getFhevmChain("anvil"));
        // The test library uses cheatcodes inside its own contracts.
        vm.allowCheatcodes(host.HCU_LIMIT_ADDRESS);
        vm.allowCheatcodes(host.ACL_ADDRESS);
        vm.allowCheatcodes(host.FHEVM_EXECUTOR_ADDRESS);
        require(block.chainid == 31337, "local chain only");
        _;
    }

    /// Three wallets put in 1,000 each.
    function open() external onLocalNode returns (Parivault fund) {
        vm.startBroadcast(_key(0));
        TestCUSD token = new TestCUSD();
        fund = new Parivault(token, vm.addr(_key(0)), 5 minutes, 30 minutes, 1 hours, 3, 50_000, 64);
        for (uint32 i = 1; i <= 3; i++) token.mint(vm.addr(_key(i)), 1_000 * USD);
        vm.stopBroadcast();
        for (uint32 i = 1; i <= 3; i++) {
            vm.broadcast(_key(i));
            token.setOperator(address(fund), type(uint48).max);
            _move(fund, i, 1_000 * USD, 0);
        }
        (externalEuint64 amount, bytes memory proof) = encryptUint64(1_500 * USD, address(fund), vm.addr(_key(0)));
        vm.broadcast(_key(0));
        fund.announceTranche(amount, proof);
    }

    /// The keeper has started the lock of 1,500 of the 3,000. Everyone asks for everything: half can be paid.
    function run(Parivault fund) external onLocalNode {
        for (uint32 i = 1; i <= 3; i++) _move(fund, i, 0, 1_000 * USD);
    }

    /// Everyone got the same half, less the same exit cost, and the published totals say so too.
    function check(Parivault fund) external onLocalNode {
        Parivault.Epoch memory e = fund.epochOf(1);
        assertTrue(decryptPublic(e.solvent));
        assertEq(decryptPublic(e.requested), 3_000 * USD);
        uint64 paid = decryptPublic(e.paid);
        assertGt(paid, 1_470 * USD);
        assertLt(paid, 1_500 * USD);
        for (uint32 i = 1; i <= 3; i++) {
            address who = vm.addr(_key(i));
            assertEq(plaintextOf(fund.asset().confidentialBalanceOf(who)), paid / 3);
            assertEq(plaintextOf(fund.holderOf(who).position), 500 * USD);
        }
    }

    function _move(Parivault fund, uint32 i, uint64 deposit, uint64 redeem) private {
        EncryptedInput memory e = encryptValues(tvUint64(deposit), tvUint64(redeem), address(fund), vm.addr(_key(i)));
        vm.broadcast(_key(i));
        fund.move(externalEuint64.wrap(e._h[0]), externalEuint64.wrap(e._h[1]), e._ip);
    }

    function _key(uint32 i) private pure returns (uint256) {
        return vm.deriveKey(ANVIL_WORDS, i);
    }
}
