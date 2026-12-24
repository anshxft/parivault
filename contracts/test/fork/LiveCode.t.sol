// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {Parivault} from "../../src/Parivault.sol";

/// Proves that the fund on BNB testnet runs exactly this source. Runs only with FORK=true.
contract LiveCodeTest is TestFhevm {
    Parivault constant LIVE = Parivault(0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83);

    function setUp() public override {}

    function test_liveFundRunsThisSource() public {
        vm.skip(!vm.envOr("FORK", false));
        fhevm.createSelectFork(getFhevmChain("bnb_smart_chain_testnet"));
        Parivault rebuilt = new Parivault(
            LIVE.asset(),
            LIVE.manager(),
            LIVE.epochLength(),
            LIVE.disclosureDelay(),
            LIVE.trancheTerm(),
            LIVE.minCrowd(),
            LIVE.yieldRate(),
            LIVE.reserveShare()
        );
        assertGt(address(LIVE).code.length, 0);
        assertEq(address(LIVE).code, address(rebuilt).code);
    }
}
