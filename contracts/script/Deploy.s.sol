// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Parivault} from "../src/Parivault.sol";

/// Deploys one fund on BNB testnet. Sign with an encrypted keystore, never a key in a file:
///   forge script script/Deploy.s.sol --rpc-url bnb_smart_chain_testnet --account breakwater --broadcast
contract Deploy is Script {
    uint256 internal constant BNB_TESTNET = 97;
    /// Zama's confidential mock USDC on BNB testnet. Anyone can mint the public token under it.
    IERC7984 internal constant CUSDC = IERC7984(0xbD875FBC6048461f703691793049Da082CeF9e78);

    error WrongChain(uint256 chainId);
    error NoSigner();

    /// Short timings, so that a visitor can watch a full epoch in one sitting.
    function run() external returns (Parivault fund) {
        if (block.chainid != BNB_TESTNET) revert WrongChain(block.chainid);
        // The signer becomes the manager for good, so refuse Foundry's placeholder address.
        if (msg.sender == DEFAULT_SENDER) revert NoSigner();
        uint64 epochLength = uint64(vm.envOr("EPOCH_LENGTH", uint256(5 minutes)));
        uint64 disclosureDelay = uint64(vm.envOr("DISCLOSURE_DELAY", uint256(30 minutes)));
        uint64 trancheTerm = uint64(vm.envOr("TRANCHE_TERM", uint256(1 hours)));
        uint32 minCrowd = uint32(vm.envOr("MIN_CROWD", uint256(3)));

        vm.startBroadcast();
        fund = new Parivault(CUSDC, msg.sender, epochLength, disclosureDelay, trancheTerm, minCrowd);
        vm.stopBroadcast();
        console2.log("Parivault", address(fund));
        console2.log("manager", fund.manager());
        console2.log("deployed in block", block.number);
    }
}
