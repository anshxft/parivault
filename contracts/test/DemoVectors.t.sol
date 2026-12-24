// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {stdJson} from "forge-std/StdJson.sol";
import {Base} from "./Base.t.sol";

/// The website's no-wallet demo repeats this contract's arithmetic in plain numbers. Both sides must agree with
/// vectors/rounds.json to the last unit, so the demo cannot promise anything the contract would not do.
contract DemoVectorsTest is Base {
    using stdJson for string;

    uint256 constant HOLDERS = 6;
    uint64 constant HELD = 1_000 * USD;
    address[] private who;

    function setUp() public override {
        super.setUp();
        disableHCULimits();
        for (uint256 i = 0; i < HOLDERS; i++) {
            who.push(makeAddr(string.concat("holder", vm.toString(i))));
            _enrol(who[i]);
        }
    }

    function test_demoMatchesTheContract() public {
        string memory json = vm.readFile("test/vectors/rounds.json");
        uint256 start = vm.snapshotState();
        uint256 count;
        for (; json.keyExists(_key(count, "")); count++) {
            _check(json, count);
            vm.revertToState(start);
        }
        assertEq(count, 8);
    }

    function _check(string memory json, uint256 index) private {
        uint256 leavers = json.readUint(_key(index, ".leavers"));
        uint64 cash = uint64(json.readUint(_key(index, ".cash")));
        uint256[] memory paid = json.readUintArray(_key(index, ".paid"));
        uint256[] memory left = json.readUintArray(_key(index, ".left"));
        uint256[] memory credit = json.readUintArray(_key(index, ".credit"));

        for (uint256 i = 0; i < HOLDERS; i++) _move(who[i], HELD, 0);
        _seal();
        _lock(uint64(HOLDERS) * HELD - cash);
        for (uint256 i = 0; i < leavers; i++) _move(who[i], 0, HELD);
        _seal();
        for (uint256 i = 0; i < leavers; i++) fund.settle(who[i]);
        for (uint256 i = 0; i < HOLDERS; i++) {
            assertEq(_wallet(who[i]), 1_000_000 * USD - HELD + paid[i], "paid");
            assertEq(_position(who[i]), left[i], "left");
        }
        _seal();
        for (uint256 i = 0; i < HOLDERS; i++) {
            _move(who[i], 0, 0);
            assertEq(_position(who[i]), left[i] + credit[i], "credit");
        }
    }

    function _key(uint256 index, string memory field) private pure returns (string memory) {
        return string.concat(".cases[", vm.toString(index), "]", field);
    }
}
