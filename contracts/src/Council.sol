// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Parivault} from "./Parivault.sol";

/// @title Council
/// @notice Three people who manage a Parivault together. Locking money takes two of them.
/// @dev The council is the fund's `manager`, so it can announce that money will be locked for a fixed time, and nothing else. It cannot
///      move, take or freeze a holder's money, stop a seal, or stop totals being published.
///
///      One person can propose an amount. Every member may decrypt it, so the second one approves a number
///      they have read. Members are fixed: losing one key leaves two, which is still enough.
contract Council is ZamaBscConfig {
    struct Proposal {
        euint64 amount;
        address proposer;
        uint64 expiresAt;
        bool done;
    }

    uint256 public constant SIZE = 3;
    uint64 public constant PROPOSAL_LIFE = 1 days;

    Parivault public immutable fund;
    mapping(address => bool) public isMember;
    mapping(uint64 => bool) public totalsShared;
    address[SIZE] private _members;
    Proposal[] private _proposals;

    event LockProposed(uint256 indexed id, address indexed by, uint64 expiresAt);
    event LockApproved(uint256 indexed id, address indexed by, uint256 indexed trancheId);
    event TotalsShared(uint64 indexed epoch);

    error BadMembers();
    error NotThisCouncil();
    error NotMember();
    error NeedsSecondMember();
    error AlreadyDone();
    error Expired();
    error EpochNotSealed();

    /// @param fund_ A fund that already names this contract's address as its manager.
    constructor(Parivault fund_, address[SIZE] memory members_) {
        if (fund_.manager() != address(this)) revert NotThisCouncil();
        fund = fund_;
        for (uint256 i = 0; i < SIZE; i++) {
            address member = members_[i];
            if (member == address(0) || isMember[member]) revert BadMembers();
            isMember[member] = true;
        }
        _members = members_;
    }

    modifier onlyMember() {
        if (!isMember[msg.sender]) revert NotMember();
        _;
    }

    /// @notice Suggest moving an encrypted amount into a time lock.
    function proposeLock(externalEuint64 amountIn, bytes calldata proof) external onlyMember returns (uint256 id) {
        euint64 amount = FHE.allowThis(FHE.fromExternal(amountIn, proof));
        _allowMembers(amount);
        id = _proposals.length;
        uint64 expiresAt = uint64(block.timestamp) + PROPOSAL_LIFE;
        _proposals.push(Proposal(amount, msg.sender, expiresAt, false));
        emit LockProposed(id, msg.sender, expiresAt);
    }

    /// @notice Agree to another member's proposal. This announces the lock on the fund. Anyone can start it once
    ///         the open epoch has closed.
    function approveLock(uint256 id) external onlyMember returns (uint256 trancheId) {
        Proposal storage p = _proposals[id];
        if (p.done) revert AlreadyDone();
        if (msg.sender == p.proposer) revert NeedsSecondMember();
        if (block.timestamp >= p.expiresAt) revert Expired();
        p.done = true;
        FHE.allowTransient(p.amount, address(fund));
        trancheId = fund.announceTranche(p.amount);
        emit LockApproved(id, msg.sender, trancheId);
    }

    /// @notice Let the members read a closed epoch's totals, which the fund gives to its manager only.
    /// @dev Anyone may call it. The fund has already replaced totals over too few people with zero.
    function shareTotals(uint64 epoch) external {
        if (totalsShared[epoch]) revert AlreadyDone();
        Parivault.Epoch memory e = fund.epochOf(epoch);
        if (e.sealedAt == 0) revert EpochNotSealed();
        totalsShared[epoch] = true;
        _allowMembers(e.requested);
        _allowMembers(e.paid);
        _allowMembers(e.liquidAfter);
        emit TotalsShared(epoch);
    }

    function members() external view returns (address[SIZE] memory) {
        return _members;
    }

    function proposalOf(uint256 id) external view returns (Proposal memory) {
        return _proposals[id];
    }

    function proposalCount() external view returns (uint256) {
        return _proposals.length;
    }

    function _allowMembers(euint64 value) private {
        for (uint256 i = 0; i < SIZE; i++) {
            FHE.allow(value, _members[i]);
        }
    }
}
