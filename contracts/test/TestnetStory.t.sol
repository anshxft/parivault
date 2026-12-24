// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Parivault} from "../src/Parivault.sol";
import {Base} from "./Base.t.sol";

/// The story that keeper/src/shortage.ts plays on BNB testnet, with its amounts and the settings of the live fund. Here every
/// amount can be read, so this shows what the evidence of the real run has to look like.
contract TestnetStoryTest is Base {
    uint64 constant ROUND = 5 minutes;
    uint64 constant LIVE_TERM = 1 hours;
    uint64[3] joined = [250 * USD, 975 * USD, 875 * USD]; // JOIN_USDC
    uint64 constant TAKEN = 100 * USD; // TAKE_USDC
    uint64 constant LOCKED = 1_000 * USD; // LOCK_USDC
    address[3] who;
    uint64 startedAt;

    function test_theBooksOfTheTestnetStoryBalance() public {
        disableHCULimits();
        fund = new Parivault(token, manager.addr, ROUND, 30 minutes, LIVE_TERM, CROWD, YIELD_BPS, 64);
        who = [alice.addr, bob.addr, carol.addr];
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(who[i]);
            token.setOperator(address(fund), type(uint48).max);
        }
        _fundYield(1_000_000 * USD);
        startedAt = uint64(block.timestamp);

        for (uint256 i = 0; i < 3; i++) {
            _move(who[i], joined[i], 0);
        }
        uint256 id = _announce(LOCKED);
        _close();

        // The normal round: there is enough, so what was asked for is paid to the last unit.
        _move(bob.addr, 0, TAKEN);
        _close();
        fund.startTranche(id);
        assertEq(_collect(bob.addr), TAKEN, "normal round");

        // The run: everybody gets the same share, and less than they asked for.
        uint64[3] memory asked;
        for (uint256 i = 0; i < 3; i++) {
            _move(who[i], 0, type(uint64).max);
            asked[i] = plaintextOf(fund.holderOf(who[i]).requested);
        }
        _close();
        Parivault.Epoch memory run = fund.epochOf(2);
        uint256 short;
        for (uint256 i = 0; i < 3; i++) {
            uint64 paid = _collect(who[i]);
            assertEq(paid, uint256(asked[i]) * plaintextOf(run.payRatio) / 4096, "not the common share");
            short += paid;
        }
        assertLe(short, plaintextOf(run.paid));
        assertApproxEqRel(short, 1_000 * USD, 0.03e18, "about half of 2,000, less the exit cost");

        // The recovery: the lock is back, and wallet 1 gets all that is left.
        vm.warp(block.timestamp + LIVE_TERM);
        fund.returnTranche(id);
        _move(alice.addr, 0, type(uint64).max);
        _move(bob.addr, 0, 0);
        uint64 rest = plaintextOf(fund.holderOf(alice.addr).requested);
        _close();
        assertEq(_collect(alice.addr), rest, "recovery");
        assertEq(_position(alice.addr), 0, "something was left behind");

        _reconcile(TAKEN + short + rest, short);
    }

    /// The same sums as keeper/src/reconcile.ts.
    function _reconcile(uint256 received, uint256 short) private {
        uint256 putIn = uint256(joined[0]) + joined[1] + joined[2];
        uint256 stillThere = uint256(_position(alice.addr)) + _position(bob.addr) + _position(carol.addr);
        uint256 worked = fund.earningUntil() - startedAt;
        uint256 interest = putIn * YIELD_BPS * worked * 17 / (10_000 * 365 days * 16) + 1;
        assertGe(received + stillThere + short / 15 + 20, putIn, "money is missing");
        assertLe(received + stillThere, putIn + interest + 20, "money from nowhere");
        emit log_named_decimal_uint("put in", putIn, 6);
        emit log_named_decimal_uint("received", received, 6);
        emit log_named_decimal_uint("still in the fund", stillThere, 6);
        emit log_named_decimal_uint("paid in the round with the run", short, 6);
        emit log_named_decimal_uint("interest at most", interest, 6);
    }

    function _close() private {
        vm.warp(block.timestamp + ROUND);
        fund.seal();
        assertTrue(decryptPublic(fund.epochOf(fund.currentEpoch() - 1).solvent));
    }

    function _collect(address holder) private returns (uint64) {
        uint64 before = _wallet(holder);
        fund.settle(holder);
        return _wallet(holder) - before;
    }
}
