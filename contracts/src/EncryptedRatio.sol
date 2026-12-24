// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";

/// @title EncryptedRatio
/// @notice Divides one encrypted number by another without decrypting either.
/// @dev FHEVM only divides by a plaintext. This runs binary long division on ciphertexts instead,
///      one quotient bit per round, and returns min(1, numerator / denominator) in 1/4096ths.
///      Both inputs must stay below 2^62 so the doubled remainder cannot wrap.
library EncryptedRatio {
    uint8 internal constant BITS = 12;
    uint64 internal constant ONE = uint64(1) << BITS;

    /// @return ratio floor(numerator * 4096 / denominator), capped at 4096. A zero denominator gives 4096.
    function cappedRatio(euint64 numerator, euint64 denominator) internal returns (euint64 ratio) {
        ebool covered = FHE.ge(numerator, denominator);
        euint64 remainder = numerator;
        ratio = FHE.asEuint64(0);

        for (uint8 i = 0; i < BITS; i++) {
            remainder = FHE.shl(remainder, 1);
            ebool fits = FHE.ge(remainder, denominator);
            remainder = FHE.select(fits, FHE.sub(remainder, denominator), remainder);
            uint64 bit = uint64(1) << (BITS - 1 - i);
            ratio = FHE.select(fits, FHE.or(ratio, bit), ratio);
        }

        // When covered, the remainder may exceed the denominator and the loop result is meaningless.
        ratio = FHE.select(covered, FHE.asEuint64(ONE), ratio);
    }

    /// @notice amount * ratio, rounded down. `amount` must stay below 2^52.
    function apply_(euint64 amount, euint64 ratio) internal returns (euint64) {
        return FHE.shr(FHE.mul(amount, ratio), BITS);
    }
}
