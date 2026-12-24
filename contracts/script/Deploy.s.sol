// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Council} from "../src/Council.sol";
import {Parivault} from "../src/Parivault.sol";

interface IPlayMoney is IERC20 {
    function mint(address to, uint256 amount) external;
}

/// Deploys one fund with its council on BNB testnet and puts in play money for interest.
/// `COUNCIL` holds the three members' addresses, separated by commas. ../deploy.ps1 fills it in.
/// Sign with an encrypted keystore, never a key in a file:
///   forge script script/Deploy.s.sol --rpc-url bnb_smart_chain_testnet --account breakwater --broadcast
contract Deploy is Script {
    uint256 internal constant BNB_TESTNET = 97;
    /// Zama's confidential mock USDC on BNB testnet. Anyone can mint the public token under it.
    IERC7984ERC20Wrapper internal constant CUSDC = IERC7984ERC20Wrapper(0xbD875FBC6048461f703691793049Da082CeF9e78);

    error WrongChain(uint256 chainId);
    error NoSigner();
    error NeedsThreeMembers();

    /// Short timings, so that a visitor can watch a full epoch in one sitting.
    function run() external returns (Parivault fund, Council council) {
        if (block.chainid != BNB_TESTNET) revert WrongChain(block.chainid);
        // The council's address depends on the signer's, so refuse Foundry's placeholder.
        if (msg.sender == DEFAULT_SENDER) revert NoSigner();
        uint64 epochLength = uint64(vm.envOr("EPOCH_LENGTH", uint256(5 minutes)));
        uint64 disclosureDelay = uint64(vm.envOr("DISCLOSURE_DELAY", uint256(30 minutes)));
        uint64 trancheTerm = uint64(vm.envOr("TRANCHE_TERM", uint256(1 hours)));
        uint32 minCrowd = uint32(vm.envOr("MIN_CROWD", uint256(3)));
        // 5% a year, sped up a hundred times so that it shows within an hour.
        uint32 yieldRate = uint32(vm.envOr("YIELD_BPS", uint256(50_000)));
        uint64 reserve = uint64(vm.envOr("YIELD_RESERVE", uint256(1_000_000e6)));
        // A quarter of everything owed has to stay in cash when money is locked.
        uint8 reserveShare = uint8(vm.envOr("RESERVE_SHARE", uint256(64)));
        address[3] memory members = _members();

        // The fund's manager can never change, so it has to name the council before that exists.
        address next = vm.computeCreateAddress(msg.sender, vm.getNonce(msg.sender) + 1);
        vm.startBroadcast();
        fund = new Parivault(CUSDC, next, epochLength, disclosureDelay, trancheTerm, minCrowd, yieldRate, reserveShare);
        council = new Council(fund, members); // reverts unless it got that address
        IPlayMoney usdc = IPlayMoney(CUSDC.underlying());
        usdc.mint(msg.sender, reserve);
        usdc.approve(address(fund), reserve);
        fund.fundYield(reserve);
        vm.stopBroadcast();
        console2.log("Parivault", address(fund));
        console2.log("Council", address(council));
        console2.log("deployed in block", block.number);
    }

    function _members() private view returns (address[3] memory members) {
        address[] memory given = vm.envAddress("COUNCIL", ",");
        if (given.length != 3) revert NeedsThreeMembers();
        for (uint256 i = 0; i < 3; i++) members[i] = given[i];
    }
}
