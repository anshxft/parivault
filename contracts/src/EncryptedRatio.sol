// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint64} from "@fhevm/solidity/lib/FHE.sol";

/// @title EncryptedRatio
/// @notice Divides one encrypted number by another without decrypting either.
/// @dev FHEVM only divides by a plaintext. This runs binary long division on ciphertexts instead and returns
///      min(1, numerator / denominator) in 1/4096ths. Each step compares the remainder with a shifted copy of
///      the denominator. The copies are made side by side, so they add nothing to the longest chain of
///      operations, which is what the network limits most tightly.
///      Both inputs must stay below 2^52, so that numerator * 4096 cannot wrap when it matters.
library EncryptedRatio {
    uint8 internal constant BITS = 12;
    uint64 internal constant ONE = uint64(1) << BITS;

    /// @param paired How many of the last bits to find two at a time. Must be even and at most 12. Each pair
    ///        shortens the longest chain by about 160,000 units and adds about 590,000 to the total.
    /// @return floor(numerator * 4096 / denominator), capped at 4096. A zero denominator gives 4096.
    function cappedRatio(euint64 numerator, euint64 denominator, uint8 paired) internal returns (euint64) {
        ebool covered = FHE.ge(numerator, denominator);
        euint64 remainder = FHE.shl(numerator, BITS);
        euint16 ratio = FHE.asEuint16(0);

        uint8 left = BITS;
        while (left > paired) {
            left--;
            euint64 step = _shifted(denominator, left);
            ebool fits = FHE.ge(remainder, step);
            ratio = FHE.select(fits, FHE.or(ratio, uint16(1) << left), ratio);
            if (left > 0) remainder = FHE.select(fits, FHE.sub(remainder, step), remainder);
        }
        while (left > 0) {
            left -= 2;
            (ratio, remainder) = _twoBits(ratio, remainder, denominator, left);
        }

        // When covered, the shifted numerator may have wrapped and the loop result is meaningless.
        return FHE.select(covered, FHE.asEuint64(ONE), FHE.asEuint64(ratio));
    }

    /// @notice amount * ratio, rounded down. `amount` must stay below 2^52.
    function apply_(euint64 amount, euint64 ratio) internal returns (euint64) {
        return FHE.shr(FHE.mul(amount, ratio), BITS);
    }

    /// @dev Tries one, two and three times the lower step at once, then picks by the answers.
    function _twoBits(euint16 ratio, euint64 remainder, euint64 denominator, uint8 low)
        private
        returns (euint16, euint64)
    {
        euint64[3] memory steps; // one, two and three times the lower step
        steps[0] = _shifted(denominator, low);
        steps[1] = _shifted(denominator, low + 1);
        steps[2] = FHE.add(steps[0], steps[1]);
        ebool[3] memory fits;
        for (uint8 i = 0; i < 3; i++) {
            fits[i] = FHE.ge(remainder, steps[i]);
        }

        ratio = FHE.select(fits[1], FHE.or(ratio, uint16(2) << low), ratio);
        ratio = FHE.select(FHE.select(fits[1], fits[2], fits[0]), FHE.or(ratio, uint16(1) << low), ratio);
        if (low == 0) return (ratio, remainder); // nothing divides what is left after the last bit
        for (uint8 i = 0; i < 3; i++) {
            steps[i] = FHE.sub(remainder, steps[i]);
        }
        remainder =
            FHE.select(fits[1], FHE.select(fits[2], steps[2], steps[1]), FHE.select(fits[0], steps[0], remainder));
        return (ratio, remainder);
    }

    function _shifted(euint64 value, uint8 by) private returns (euint64) {
        return by == 0 ? value : FHE.shl(value, by);
    }
}
