// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {EncryptedRatio} from "../src/EncryptedRatio.sol";

contract RatioHarness is ZamaBscConfig {
    euint64 public result;
    uint8 public paired;

    function pair(uint8 bits) external {
        paired = bits;
    }

    function run(uint64 a, uint64 b) external {
        result = FHE.allowThis(EncryptedRatio.cappedRatio(FHE.asEuint64(a), FHE.asEuint64(b), paired));
    }
}

contract EncryptedRatioTest is TestFhevm {
    RatioHarness h;

    function setUp() public override {
        super.setUp();
        h = new RatioHarness();
    }

    function _expected(uint64 a, uint64 b) internal pure returns (uint64) {
        return a >= b ? 4096 : uint64((uint256(a) * 4096) / b);
    }

    function _check(uint64 a, uint64 b) internal {
        h.run(a, b);
        assertEq(plaintextOf(h.result()), _expected(a, b));
    }

    function test_edges() public {
        _check(0, 0);
        _check(5, 0);
        _check(0, 5);
        _check(7, 7);
        resetHCU();
        _check(6, 7);
        resetHCU();
        _check(1, 1 << 50);
        resetHCU();
        _check((1 << 50) - 1, 1 << 50);
        resetHCU();
        _check(1 << 50, 1);
    }

    /// forge-config: default.fuzz.runs = 64
    function testFuzz_matchesPlainDivision(uint64 a, uint64 b, uint8 pairs) public {
        h.pair(uint8(bound(pairs, 0, 6)) * 2);
        _check(uint64(bound(a, 0, 1 << 50)), uint64(bound(b, 0, 1 << 50)));
    }
}
