// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Parivault} from "../../src/Parivault.sol";

/// Proves that the fund on BNB testnet runs exactly this source. Runs only with FORK=true.
contract LiveCodeTest is TestFhevm {
    Parivault constant LIVE = Parivault(0xdE03727BeE1e94451dD5C4189350645292cbD4fa);

    function setUp() public override {}

    function test_liveFundRunsThisSource() public {
        vm.skip(!vm.envOr("FORK", false));
        fhevm.createSelectFork(getFhevmChain("bnb_smart_chain_testnet"));
        IERC7984 asset = LIVE.asset();
        Parivault rebuilt = new Parivault(
            asset, LIVE.manager(), LIVE.epochLength(), LIVE.disclosureDelay(), LIVE.trancheTerm(), LIVE.minCrowd()
        );
        assertGt(address(LIVE).code.length, 0);
        assertEq(address(LIVE).code, address(rebuilt).code);
    }
}
