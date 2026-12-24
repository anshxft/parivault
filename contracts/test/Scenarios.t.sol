// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {stdJson} from "forge-std/StdJson.sol";
import {euint64} from "encrypted-types/EncryptedTypes.sol";
import {Base} from "./Base.t.sol";
import {Parivault} from "../src/Parivault.sol";

/// Ten stories, from a calm round to shortage after shortage. The website's simulator writes down what should
/// happen in vectors/scenarios.json. Here the encrypted contract plays the same steps and must agree on every
/// ratio, payout, position and total.
contract ScenariosTest is Base {
    using stdJson for string;

    uint256 constant SURPLUS_SLOT = 5; // forge inspect Parivault storage
    uint256 constant OWED_SLOT = 7;
    uint64 constant START = 1_000_000 * USD;
    string json;
    address[] who;
    uint256[] tranches; // the story's lock number to the contract's id
    uint256[] pending; // announced in the round before
    uint256[] due; // announced two rounds before

    function setUp() public override {
        super.setUp();
        disableHCULimits(); // many user transactions share one forge transaction; Parivault.t.sol checks cost
        json = vm.readFile("test/vectors/scenarios.json");
        fund = new Parivault(token, manager.addr, EPOCH, DELAY, TERM, CROWD, YIELD_BPS, 64);
        for (uint256 i = 0; i < 6; i++) {
            who.push(makeAddr(string.concat("person", vm.toString(i))));
            _enrol(who[i]);
        }
    }

    function test_A_normalLiquidity() public {
        _play(0);
    }

    function test_B_moderateShortage() public {
        _play(1);
    }

    function test_C_severeShortage() public {
        _play(2);
    }

    function test_D_largeInvestorLeaves() public {
        _play(3);
    }

    function test_E_tooFewToShowATotal() public {
        _play(4);
    }

    function test_F_onlyBlankMoves() public {
        _play(5);
    }

    function test_G_shortageThenFullRecovery() public {
        _play(6);
    }

    function test_H_nobodyWithdraws() public {
        _play(7);
    }

    function test_I_shortageAfterShortage() public {
        _play(8);
    }

    function test_J_collectedThreeRoundsLate() public {
        _play(9);
    }

    function _play(uint256 story) private {
        string memory at = string.concat(".stories[", vm.toString(story), "]");
        uint256[] memory deposits = json.readUintArray(string.concat(at, ".deposits"));
        for (uint256 i = 0; i < 6; i++) {
            if (deposits[i] > 0) _move(who[i], uint64(deposits[i]) * USD, 0);
        }
        uint256 count;
        for (; json.keyExists(_key(at, count, "")); count++) {
            _step(_key(at, count, ""), uint64(count));
        }
        assertGe(count, 3);
    }

    function _step(string memory at, uint64 round) private {
        for (uint256 i = 0; i < due.length; i++) {
            fund.startTranche(due[i]);
        }
        due = pending;
        delete pending;
        uint256[] memory list = json.readUintArray(string.concat(at, ".returns"));
        for (uint256 i = 0; i < list.length; i++) {
            vm.warp(block.timestamp + TERM);
            fund.returnTranche(tranches[list[i]]);
        }
        list = json.readUintArray(string.concat(at, ".collectFirst"));
        for (uint256 i = 0; i < list.length; i++) {
            fund.settle(who[list[i]]);
        }
        list = json.readUintArray(string.concat(at, ".asks"));
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] > 0) _move(who[i], 0, uint64(list[i]) * USD);
        }
        list = json.readUintArray(string.concat(at, ".blanks"));
        for (uint256 i = 0; i < list.length; i++) {
            _move(who[list[i]], 0, 0);
        }
        uint64 lock = uint64(json.readUint(string.concat(at, ".lock")));
        if (lock > 0) {
            uint256 id = _announce(lock * USD);
            tranches.push(id);
            pending.push(id);
        }
        _seal();
        _collect(at, round);
        _compare(string.concat(at, ".expected"), round);
    }

    function _collect(string memory at, uint64 round) private {
        if (json.readBool(string.concat(at, ".collectAll"))) {
            for (uint256 i = 0; i < 6; i++) {
                Parivault.Holder memory h = fund.holderOf(who[i]);
                if (euint64.unwrap(h.requested) != 0 && h.requestEpoch == round) fund.settle(who[i]);
            }
            return;
        }
        uint256[] memory list = json.readUintArray(string.concat(at, ".collect"));
        for (uint256 i = 0; i < list.length; i++) {
            fund.settle(who[list[i]]);
        }
    }

    function _compare(string memory at, uint64 round) private {
        Parivault.Epoch memory e = fund.epochOf(round);
        assertTrue(decryptPublic(e.solvent), "solvent");
        assertEq(plaintextOf(e.fillRatio), json.readUint(string.concat(at, ".fill")), "fill");
        assertEq(plaintextOf(e.payRatio), json.readUint(string.concat(at, ".pay")), "pay");
        bool shown = json.readUint(string.concat(at, ".leavers")) >= CROWD;
        assertEq(plaintextOf(e.requested), shown ? json.readUint(string.concat(at, ".requested")) : 0, "requested");
        assertEq(plaintextOf(e.paid), shown ? json.readUint(string.concat(at, ".paid")) : 0, "paid");
        assertEq(plaintextOf(fund.liquid()), json.readUint(string.concat(at, ".liquid")), "liquid");
        assertEq(_stored(SURPLUS_SLOT), json.readUint(string.concat(at, ".surplus")), "surplus");
        assertEq(_stored(OWED_SLOT), json.readUint(string.concat(at, ".owed")), "owed");
        uint256[] memory positions = json.readUintArray(string.concat(at, ".positions"));
        uint256[] memory received = json.readUintArray(string.concat(at, ".received"));
        for (uint256 i = 0; i < 6; i++) {
            if (euint64.unwrap(fund.holderOf(who[i]).position) != 0) {
                assertEq(_position(who[i]), positions[i], "position");
            }
            assertEq(_wallet(who[i]) + _deposited(at, i), START + received[i], "received");
        }
    }

    function _deposited(string memory at, uint256 i) private view returns (uint256) {
        bytes memory full = bytes(at);
        uint256 end;
        while (full[end] != "]") end++;
        bytes memory story = new bytes(end + 1);
        for (uint256 k = 0; k <= end; k++) {
            story[k] = full[k];
        }
        return json.readUintArray(string.concat(string(story), ".deposits"))[i] * USD;
    }

    function _stored(uint256 slot) private returns (uint256) {
        return plaintextOf(euint64.wrap(vm.load(address(fund), bytes32(slot))));
    }

    function _key(string memory at, uint256 step, string memory field) private pure returns (string memory) {
        return string.concat(at, ".steps[", vm.toString(step), "]", field);
    }
}
