// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {Parivault} from "../../src/Parivault.sol";

interface IMintable {
    function mint(address to, uint256 amount) external;
    function approve(address spender, uint256 amount) external returns (bool);
}

/// Full user journey against the protocol and the token that are live on BNB testnet.
/// Runs only with FORK=true, because it needs the network.
contract BnbTestnetForkTest is TestFhevm {
    IERC7984ERC20Wrapper constant CUSDC = IERC7984ERC20Wrapper(0xbD875FBC6048461f703691793049Da082CeF9e78);
    IMintable constant USDC = IMintable(0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC);
    uint64 constant USD = 1e6;

    bool forked;
    Parivault fund;
    address[3] who;

    function setUp() public override {
        forked = vm.envOr("FORK", false);
        if (!forked) return;
        fhevm.createSelectFork(getFhevmChain("bnb_smart_chain_testnet"));
        // The supply was encrypted before the fork, so its value cannot be read here. Any value works.
        forkUnknown(CUSDC.confidentialTotalSupply(), 1_000_000 * USD);
        fund = new Parivault(CUSDC, address(this), 5 minutes, 30 minutes, 1 hours, 3, 50_000, 64);
        for (uint256 i = 0; i < 3; i++) {
            who[i] = makeAddr(string.concat("parivault-user-", vm.toString(i)));
            vm.startPrank(who[i]);
            USDC.mint(who[i], 1_000 * USD);
            USDC.approve(address(CUSDC), type(uint256).max);
            CUSDC.wrap(who[i], 1_000 * USD);
            CUSDC.setOperator(address(fund), type(uint48).max);
            vm.stopPrank();
        }
    }

    function test_depositAndRedeemWithTheLiveToken() public {
        vm.skip(!forked);
        resetHCU();
        for (uint256 i = 0; i < 3; i++) {
            _move(who[i], 1_000 * USD, 0);
            assertEq(plaintextOf(CUSDC.confidentialBalanceOf(who[i])), 0);
        }
        _seal();
        for (uint256 i = 0; i < 3; i++) {
            _move(who[i], 0, 400 * USD);
        }
        _seal();
        assertTrue(decryptPublic(fund.epochOf(1).solvent));
        for (uint256 i = 0; i < 3; i++) {
            fund.settle(who[i]);
            resetHCU();
            assertEq(plaintextOf(CUSDC.confidentialBalanceOf(who[i])), 400 * USD);
            assertEq(plaintextOf(fund.holderOf(who[i]).position), 600 * USD);
        }
    }

    /// The most expensive seal: money locked, a shortage, and credit still owed from the shortage before.
    function test_shortSealsFitTheLiveLimits() public {
        vm.skip(!forked);
        resetHCU();
        for (uint256 i = 0; i < 3; i++) _move(who[i], 1_000 * USD, 0);
        (externalEuint64 amount, bytes memory proof) = encryptUint64(1_500 * USD, address(fund), address(this));
        uint256 id = fund.announceTranche(amount, proof);
        _seal();
        _seal();
        fund.startTranche(id);
        resetHCU();
        // Every call from here on also pays interest, out of money wrapped by the live token.
        USDC.mint(address(this), 1_000_000 * USD);
        USDC.approve(address(fund), type(uint256).max);
        fund.fundYield(1_000_000 * uint64(USD));
        resetHCU();
        for (uint256 round = 0; round < 2; round++) {
            for (uint256 i = 0; i < 3; i++) _move(who[i], 0, 900 * USD);
            _seal();
        }
        for (uint256 i = 1; i < 3; i++) assertTrue(decryptPublic(fund.epochOf(uint64(i)).solvent));
        assertGt(fund.yieldCommitted(), 0, "no interest was paid");
        // Settling returns the unpaid part to the position. Until then it sits in the pending request.
        fund.settle(who[0]);
        resetHCU();
        assertGt(plaintextOf(fund.holderOf(who[0]).position), 400 * USD, "the shortage never happened");
        assertLt(plaintextOf(CUSDC.confidentialBalanceOf(who[0])), 600 * USD);
    }

    function _move(address user, uint64 deposit, uint64 redeem) private {
        EncryptedInput memory e = encryptValues(tvUint64(deposit), tvUint64(redeem), address(fund), user);
        uint256 before = gasleft();
        vm.prank(user);
        fund.move(externalEuint64.wrap(e._h[0]), externalEuint64.wrap(e._h[1]), e._ip);
        emit log_named_uint("move gas", before - gasleft());
        resetHCU();
    }

    function _seal() private {
        vm.warp(block.timestamp + 5 minutes);
        uint256 before = gasleft();
        fund.seal();
        emit log_named_uint("seal gas", before - gasleft());
        resetHCU();
    }
}
