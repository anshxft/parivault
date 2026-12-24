// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";

/// Puts Zama's cleartext test stack onto a local anvil node, where it stays for script/Rehearse.s.sol.
/// The stack is too large to deploy from a script. Runs only with LOCAL_STACK=true.
contract LocalStackTest is TestFhevm {
    function setUp() public override {}

    function test_prepareLocalNode() public {
        vm.skip(!vm.envOr("LOCAL_STACK", false));
        fhevm.createSelectFork(getFhevmChain("anvil"));
    }
}
