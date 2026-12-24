// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, euint64, euint128, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EncryptedRatio} from "./EncryptedRatio.sol";

/// @title Parivault
/// @notice A pooled fund whose redemption queue is encrypted, so a run has nothing to feed on.
/// @dev Part of the fund is liquid, the rest sits in time-locked tranches. Each epoch collects encrypted
///      redemption requests. Sealing it computes one encrypted fill ratio, min(1, liquid / requested),
///      and every request in that epoch is filled at that same ratio. What is not filled returns to the
///      holder's position, so no request is ever senior to another.
///
///      When an epoch falls short, the filled part of each request pays an exit cost that grows with the
///      shortage. The cost stays in the fund and is credited at later seals to whoever is still holding.
///      This does not hide a shortage from someone who probes with a tiny redemption. It taxes acting on
///      what the probe shows, so leaving out of fear alone is the losing move while the fund is sound.
///
///      Deposits and redemptions share one entry point, `move`, and always touch the same storage and
///      token calls. An observer sees that a wallet used the fund, not which way the money went.
///
///      While a tranche is locked, every position earns interest at one public yearly rate, paid from money
///      anyone has put in with `fundYield`. The rate never depends on how much is locked, because holders
///      could then work that amount out from their own interest.
///
///      Unaudited testnet software. Tranches model illiquid assets; no real asset is bought and the
///      interest is simulated.
contract Parivault is ZamaBscConfig, ReentrancyGuard {
    using EncryptedRatio for euint64;
    using SafeERC20 for IERC20;

    struct Holder {
        euint64 position; // earning balance
        euint64 requested; // redemption waiting in `requestEpoch`
        euint64 lastFill; // amount paid at the latest settlement
        euint64 creditSeen; // value of `_creditIndex` already applied to `position`
        uint64 requestEpoch;
    }

    struct Epoch {
        euint64 requested; // zero when fewer than `minCrowd` wallets withdrew
        euint64 paid; // zero in the same case
        euint64 fillRatio; // share of each request that leaves the queue
        euint64 payRatio; // share of each request that is paid, after the exit cost
        ebool solvent;
        euint64 liquidAfter; // zero when fewer than `minCrowd` wallets deposited
        uint64 startedAt;
        uint64 sealedAt;
        uint32 crowd; // wallets that moved during the epoch
        bool disclosed;
    }

    struct Tranche {
        euint64 amount; // what the manager asked for until the tranche starts, then what was really locked
        uint64 announcedIn; // epoch in which it was announced. It can only start `NOTICE` epochs later
        uint64 unlocksAt; // zero until it starts
        bool returned;
    }

    /// @dev Epochs from the announcement of a tranche to its start. At least one of them is open to everyone in full.
    uint64 public constant NOTICE = 2;
    /// @dev Epoch lengths from the close of the epoch of the announcement until it lapses. The epoch in between takes one,
    ///      or two if its first move comes late. If nobody closes it when it is due, the tranche can lapse.
    uint64 public constant LAPSES_AFTER = 4;
    /// @dev Keeps amount * 4096 inside 64 bits. About 1.1 billion units of a 6-decimal token.
    uint64 public constant CAPACITY = uint64(1) << 50;
    /// @notice Most one move can deposit, about 137,000 units of a 6-decimal token. Larger deposits move zero.
    uint64 public constant MAX_DEPOSIT = uint64(1) << 37;
    /// @notice Exit cost as a share of each payout is (1 - fillRatio) / 2^5 while at least a third is filled,
    ///         and (2 - 4 * fillRatio) / 2^5 below that. It nears 6.25% as liquidity nears zero.
    uint8 public constant EXIT_COST_SHIFT = 5;
    /// @notice One seal credits holders at most 1/2^6 of their position. The rest waits for later seals.
    uint8 public constant CREDIT_SHIFT = 6;
    /// @dev How many bits of the fill ratio are found in pairs. Chosen by measuring: it brings the longest chain
    ///      in `seal` under 4M units and leaves the total under 19M, of the network's 5M and 20M.
    uint8 private constant PAIRED_BITS = 4;
    uint8 private constant CREDIT_BITS = EncryptedRatio.BITS + CREDIT_SHIFT;
    /// @dev Where the two exit cost slopes meet: a third, in 1/4096ths.
    uint32 private constant DEEP_SHORTAGE = 1365;
    /// @dev Most interest added at once, in 1/2^18ths. Keeps position total * interest inside 64 bits.
    uint256 private constant MAX_GROWTH = 1 << EncryptedRatio.BITS;
    /// @dev Turns basis points per year times seconds into 1/2^18ths.
    uint256 private constant YEAR_BPS = 10_000 * 365 days;

    IERC7984ERC20Wrapper public immutable asset;
    address public immutable manager;
    uint64 public immutable epochLength;
    uint64 public immutable disclosureDelay;
    uint64 public immutable trancheTerm;
    /// @notice Totals over fewer real amounts than this are shown as zero, because a total over one or two
    ///         people is close to reading them directly. Blank moves do not count. The contract counts
    ///         wallets, so one person using several still counts more than once.
    uint32 public immutable minCrowd;
    /// @notice Interest on every position while a tranche is locked, in basis points per year.
    uint32 public immutable yieldRate;
    /// @notice Cash that a new tranche must leave behind, in 1/256ths of everything owed at the last seal.
    uint8 public immutable reserveShare;

    uint64 public currentEpoch;
    uint64 public epochStartedAt;
    uint32 public currentCrowd;
    uint64 public currentMoves; // moves this epoch, counting repeats by one wallet

    euint64 private _liquid;
    euint64 private _requested;
    euint64 private _lockable; // liquid at the last seal, less the reserve and what was locked since
    euint64 private _active; // sum of settled positions, the base for credits
    euint64 private _surplus; // exit costs not yet credited
    euint64 private _creditIndex; // running credit per unit of position, in 1/2^18ths
    euint64 private _owed; // upper bound on everything the fund owes holders
    euint64 private _owedAtSeal; // `_owed` when the last epoch closed
    euint32 private _leavers; // wallets whose first move this epoch withdrew something
    euint32 private _joiners; // wallets whose first move this epoch deposited something
    mapping(address => Holder) private _holders;
    mapping(uint64 => Epoch) private _epochs;
    Tranche[] private _tranches;

    /// @notice Interest runs until this time. Each new tranche moves it forward.
    uint64 public earningUntil;
    uint64 private _accruedAt;
    uint64 private _growthCarry; // interest too small to add yet, in 1/YEAR_BPS of a unit of `_creditIndex`
    uint64 public totalMoves; // moves since the start, a public bound on how much can be in the fund
    uint64 public yieldFunded; // everything put in through `fundYield`
    /// @notice The most interest that can have been paid so far. The real amount is lower, and encrypted.
    uint64 public yieldCommitted;
    bool private _reserveTaken; // whether the reserve has been taken off `_lockable` since the last seal

    event Moved(address indexed holder, uint64 indexed epoch);
    event Settled(address indexed holder, uint64 indexed epoch);
    event EpochSealed(uint64 indexed epoch, ebool solvent);
    event EpochDisclosed(uint64 indexed epoch, euint64 requested, euint64 paid);
    event TrancheAnnounced(uint256 indexed id, uint64 indexed epoch);
    event TrancheLocked(uint256 indexed id, uint64 unlocksAt);
    event TrancheReturned(uint256 indexed id);
    event YieldFunded(address indexed from, uint64 amount);

    error NotManager();
    error InvalidConfig();
    error EpochStillOpen(uint64 endsAt);
    error EpochOver();
    error EpochNotSealed();
    error NothingToSettle();
    error TooEarly(uint64 allowedAt);
    error AlreadyDone();
    error CrowdTooSmall(uint32 crowd, uint32 needed);
    error NotYourAmount();
    error NotStarted();
    error WrongEpoch(uint64 startsIn);
    error Lapsed();
    error TooMuchYield();

    constructor(
        IERC7984ERC20Wrapper asset_,
        address manager_,
        uint64 epochLength_,
        uint64 disclosureDelay_,
        uint64 trancheTerm_,
        uint32 minCrowd_,
        uint32 yieldRate_,
        uint8 reserveShare_
    ) {
        if (address(asset_) == address(0) || manager_ == address(0) || epochLength_ == 0 || minCrowd_ == 0) {
            revert InvalidConfig();
        }
        asset = asset_;
        manager = manager_;
        epochLength = epochLength_;
        disclosureDelay = disclosureDelay_;
        trancheTerm = trancheTerm_;
        minCrowd = minCrowd_;
        yieldRate = yieldRate_;
        reserveShare = reserveShare_;
        epochStartedAt = uint64(block.timestamp);

        _liquid = FHE.allowThis(FHE.asEuint64(0));
        _requested = FHE.allowThis(FHE.asEuint64(0));
        _lockable = FHE.allowThis(FHE.asEuint64(0));
        _active = FHE.allowThis(FHE.asEuint64(0));
        _surplus = FHE.allowThis(FHE.asEuint64(0));
        _creditIndex = FHE.allowThis(FHE.asEuint64(0));
        _owed = FHE.allowThis(FHE.asEuint64(0));
        _owedAtSeal = _owed;
        _leavers = FHE.allowThis(FHE.asEuint32(0));
        _joiners = FHE.allowThis(FHE.asEuint32(0));
    }

    // ----------------------------------------------------------------- holders

    /// @notice Deposit, request a redemption, do both, or do neither (send two zeros as a decoy).
    /// @dev The caller must first make this contract an operator on `asset`.
    ///      Once the epoch's time is up nobody can join it, however late it is sealed. An epoch without moves
    ///      has nobody to be fair to, so its clock starts again with the first move.
    ///      Oversized redemptions are trimmed to the position. Deposits above `MAX_DEPOSIT` or capacity move zero.
    function move(externalEuint64 depositIn, externalEuint64 redeemIn, bytes calldata proof) external nonReentrant {
        if (block.timestamp >= epochStartedAt + epochLength) {
            if (currentMoves != 0) revert EpochOver();
            epochStartedAt = uint64(block.timestamp);
        }
        euint64 deposit = FHE.fromExternal(depositIn, proof);
        euint64 redeem = FHE.fromExternal(redeemIn, proof);

        _accrueYield(); // first, so that a new deposit earns nothing for the time before it
        Holder storage h = _holders[msg.sender];
        _applyCredit(h);
        if (_needsSettlement(h)) _settle(msg.sender, h);
        bool firstMove = !FHE.isInitialized(h.requested);

        euint64 received = _pull(deposit);
        euint64 position = FHE.add(h.position, received);
        euint64 queued = FHE.min(redeem, position);
        if (firstMove) _countWallet(received, queued);

        _setPosition(h, msg.sender, FHE.sub(position, queued));
        _setRequested(h, msg.sender, FHE.add(_orZero(h.requested), queued));
        h.requestEpoch = currentEpoch;

        _liquid = FHE.allowThis(FHE.add(_liquid, received));
        _requested = FHE.allowThis(FHE.add(_requested, queued));
        _active = FHE.allowThis(FHE.sub(FHE.add(_active, received), queued));
        _owed = FHE.allowThis(FHE.add(_owed, received));

        emit Moved(msg.sender, currentEpoch);
    }

    /// @notice Pay out a holder's request from a sealed epoch. Anyone may call it for anyone.
    function settle(address holder) external nonReentrant {
        Holder storage h = _holders[holder];
        if (!_needsSettlement(h)) revert NothingToSettle();
        _applyCredit(h);
        _settle(holder, h);
    }

    // ------------------------------------------------------------------ epochs

    /// @notice Close the current epoch and fix one encrypted fill ratio for every request in it.
    function seal() external nonReentrant {
        uint64 endsAt = epochStartedAt + epochLength;
        if (block.timestamp < endsAt) revert EpochStillOpen(endsAt);

        // Checked first because sealing only moves value between `_owed` and `_surplus`, never their sum,
        // and a check at the end would sit on top of the deepest chain of encrypted operations.
        ebool solvent = _isSolvent();
        euint64 cash = _liquid; // interest due now counts from the next epoch, which keeps the ratio's chain short
        _accrueYield();
        _creditStayers();

        euint64 requested = _requested;
        euint64 fillRatio = EncryptedRatio.cappedRatio(cash, requested, PAIRED_BITS);
        (euint64 payRatio, euint64 costRatio) = _splitFill(fillRatio);
        euint64 paid = requested.apply_(payRatio);
        euint64 exitCost = requested.apply_(costRatio);

        _liquid = FHE.allowThis(FHE.sub(_liquid, paid));
        _lockable = _liquid;
        _reserveTaken = false;
        _surplus = FHE.allowThis(FHE.add(_surplus, exitCost));
        _owed = FHE.allowThis(FHE.sub(_owed, exitCost));
        _owedAtSeal = _owed;

        FHE.allowThis(fillRatio);
        FHE.allowThis(payRatio);

        uint64 sealedEpoch = currentEpoch;
        _epochs[sealedEpoch] = Epoch({
            requested: requested,
            paid: paid,
            fillRatio: fillRatio,
            payRatio: payRatio,
            solvent: solvent,
            liquidAfter: _liquid,
            startedAt: epochStartedAt,
            sealedAt: uint64(block.timestamp),
            crowd: currentCrowd,
            disclosed: false
        });
        _showTotals(_epochs[sealedEpoch]);

        _requested = FHE.allowThis(FHE.asEuint64(0));
        currentEpoch = sealedEpoch + 1;
        currentCrowd = 0;
        currentMoves = 0;
        _leavers = FHE.allowThis(FHE.asEuint32(0));
        _joiners = FHE.allowThis(FHE.asEuint32(0));
        epochStartedAt = uint64(block.timestamp);

        emit EpochSealed(sealedEpoch, solvent);
    }

    /// @notice Open a sealed epoch's totals to everyone once the delay has passed. The manager cannot stop it.
    function disclose(uint64 epoch) external {
        Epoch storage e = _epochs[epoch];
        if (e.sealedAt == 0) revert EpochNotSealed();
        if (e.disclosed) revert AlreadyDone();
        if (e.crowd < minCrowd) revert CrowdTooSmall(e.crowd, minCrowd);
        uint64 allowedAt = e.sealedAt + disclosureDelay;
        if (block.timestamp < allowedAt) revert TooEarly(allowedAt);

        e.disclosed = true;
        FHE.makePubliclyDecryptable(e.requested);
        FHE.makePubliclyDecryptable(e.paid);
        emit EpochDisclosed(epoch, e.requested, e.paid);
    }

    // ---------------------------------------------------------------- interest

    /// @notice Put in public tokens to pay interest from. Anyone may, and nobody can take them back.
    /// @dev Pulled as public tokens and wrapped here, because a confidential transfer that falls short moves
    ///      zero without saying so.
    function fundYield(uint64 amount) external nonReentrant {
        if (uint256(yieldFunded) + amount > CAPACITY) revert TooMuchYield();
        yieldFunded += amount;
        uint256 tokens = amount * asset.rate();
        IERC20 token = IERC20(asset.underlying());
        token.safeTransferFrom(msg.sender, address(this), tokens);
        token.forceApprove(address(asset), tokens);
        asset.wrap(address(this), tokens);
        emit YieldFunded(msg.sender, amount);
    }

    // ----------------------------------------------------------------- manager

    /// @notice Announce that liquid money will go into a time-locked tranche. Tokens never leave this contract.
    /// @dev Requests made in this epoch and in the whole next one are filled from cash the tranche cannot touch.
    ///      One epoch would not do: announced in its last second, nobody could still react.
    function announceTranche(externalEuint64 amountIn, bytes calldata proof) external returns (uint256 id) {
        if (msg.sender != manager) revert NotManager();
        return _announce(FHE.fromExternal(amountIn, proof));
    }

    /// @notice The same for a manager that is a contract and already holds the encrypted amount.
    /// @dev Without the permission check a manager could pass in a holder's position and learn about it.
    function announceTranche(euint64 amount) external returns (uint256 id) {
        if (msg.sender != manager) revert NotManager();
        if (!FHE.isSenderAllowed(amount)) revert NotYourAmount();
        return _announce(amount);
    }

    function _announce(euint64 wanted) private returns (uint256 id) {
        id = _tranches.length;
        _tranches.push(Tranche(FHE.allowThis(wanted), currentEpoch, 0, false));
        emit TrancheAnnounced(id, currentEpoch);
    }

    /// @notice Start an announced tranche, two epochs after its announcement. Anyone may, but only within
    ///         `LAPSES_AFTER` epoch lengths of the close of the epoch it was announced in.
    /// @dev Trimmed to what was liquid at the last seal less the reserve, never to the live balance. Trimming to
    ///      the live balance would let the manager lock "everything" between two deposits and read the first one.
    ///      The manager cannot read the trimmed amount, because after a quiet epoch it could be one deposit.
    function startTranche(uint256 id) external {
        Tranche storage t = _tranches[id];
        if (t.unlocksAt != 0) revert AlreadyDone();
        if (currentEpoch != t.announcedIn + NOTICE) revert WrongEpoch(t.announcedIn + NOTICE);
        // Not counted from the last seal: an epoch without moves stays open for as long as nobody closes it, so the
        // manager could keep the notice behind it and start on a day of its choice.
        if (block.timestamp >= _epochs[t.announcedIn].sealedAt + LAPSES_AFTER * epochLength) revert Lapsed();

        _accrueYield();
        if (!_reserveTaken) _takeReserve();
        euint64 amount = FHE.allowThis(FHE.min(t.amount, _lockable));
        _lockable = FHE.allowThis(FHE.sub(_lockable, amount));
        _liquid = FHE.allowThis(FHE.sub(_liquid, amount));

        uint64 unlocksAt = uint64(block.timestamp) + trancheTerm;
        earningUntil = unlocksAt;
        t.amount = amount;
        t.unlocksAt = unlocksAt;
        emit TrancheLocked(id, unlocksAt);
    }

    /// @notice Return a matured tranche to the liquid side. Anyone may call it.
    function returnTranche(uint256 id) external {
        Tranche storage t = _tranches[id];
        if (t.unlocksAt == 0) revert NotStarted();
        if (t.returned) revert AlreadyDone();
        if (block.timestamp < t.unlocksAt) revert TooEarly(t.unlocksAt);
        t.returned = true;
        _liquid = FHE.allowThis(FHE.add(_liquid, t.amount));
        emit TrancheReturned(id);
    }

    // ------------------------------------------------------------------- views

    function holderOf(address holder) external view returns (Holder memory) {
        return _holders[holder];
    }

    function epochOf(uint64 epoch) external view returns (Epoch memory) {
        return _epochs[epoch];
    }

    function trancheOf(uint256 id) external view returns (Tranche memory) {
        return _tranches[id];
    }

    function trancheCount() external view returns (uint256) {
        return _tranches.length;
    }

    function liquid() external view returns (euint64) {
        return _liquid;
    }

    // ---------------------------------------------------------------- internal

    function _needsSettlement(Holder storage h) private view returns (bool) {
        return FHE.isInitialized(h.requested) && h.requestEpoch < currentEpoch;
    }

    /// @dev Must run before `position` changes, so credits only reach money that was in the fund at a seal.
    ///      Exit costs are credited one seal after they are paid, so money deposited in between shares them.
    function _applyCredit(Holder storage h) private {
        if (!FHE.isInitialized(h.position)) {
            h.position = FHE.allowThis(FHE.asEuint64(0));
        } else if (euint64.unwrap(h.creditSeen) != euint64.unwrap(_creditIndex)) {
            euint128 growth = FHE.asEuint128(FHE.sub(_creditIndex, h.creditSeen));
            euint128 scaled = FHE.shr(FHE.mul(FHE.asEuint128(h.position), growth), CREDIT_BITS);
            euint64 credit = FHE.asEuint64(scaled);
            h.position = FHE.allowThis(FHE.add(h.position, credit));
            _active = FHE.allowThis(FHE.add(_active, credit));
        }
        h.creditSeen = _creditIndex;
    }

    /// @dev Rounding favours the fund: fill and remainder each round down, so a holder can lose at most
    ///      two base units and the sum of positions never exceeds `_owed`.
    function _settle(address holder, Holder storage h) private {
        uint64 epoch = h.requestEpoch;
        Epoch storage e = _epochs[epoch];
        euint64 pay = h.requested.apply_(e.payRatio);
        euint64 unfilled = h.requested.apply_(FHE.sub(EncryptedRatio.ONE, e.fillRatio));

        _setPosition(h, holder, FHE.add(h.position, unfilled));
        _active = FHE.allowThis(FHE.add(_active, unfilled));
        h.requested = euint64.wrap(0);

        FHE.allowTransient(pay, address(asset));
        euint64 sent = asset.confidentialTransfer(holder, pay);
        h.lastFill = FHE.allowThis(sent);
        FHE.allow(sent, holder);
        _owed = FHE.allowThis(FHE.sub(_owed, sent));

        emit Settled(holder, epoch);
    }

    /// @dev Credits exit costs from earlier epochs to positions active now. The rate rounds down and the
    ///      amount booked as owed rounds up, so holders can always be paid what the index promises.
    function _creditStayers() private {
        euint64 rate = EncryptedRatio.cappedRatio(FHE.shl(_surplus, CREDIT_SHIFT), _active, 0);
        uint64 roundUp = (uint64(1) << CREDIT_BITS) - 1;
        euint64 credited = FHE.shr(FHE.add(FHE.mul(_active, rate), roundUp), CREDIT_BITS);

        _creditIndex = FHE.allowThis(FHE.add(_creditIndex, rate));
        _surplus = FHE.allowThis(FHE.sub(_surplus, credited));
        _owed = FHE.allowThis(FHE.add(_owed, credited));
    }

    /// @dev Adds interest for the time a tranche was locked since the last call. Overlapping tranches count once.
    ///      Everything that decides whether and how much is paid here is public, so the answer tells nobody
    ///      anything. In particular it is never compared with an encrypted total: the fund must hold enough
    ///      for the most that `totalMoves` could have brought in, or it pays no interest for this stretch.
    function _accrueYield() private {
        uint256 to = block.timestamp < earningUntil ? block.timestamp : earningUntil;
        uint256 from = _accruedAt;
        _accruedAt = uint64(block.timestamp);
        if (to <= from) return;

        uint256 scaled = (to - from) * yieldRate * (uint256(1) << CREDIT_BITS) + _growthCarry;
        uint256 growth = scaled / YEAR_BPS;
        _growthCarry = uint64(scaled % YEAR_BPS);
        if (growth == 0) return;
        if (growth > MAX_GROWTH) growth = MAX_GROWTH;

        uint256 worst = ((_mostActive() * growth) >> CREDIT_BITS) + 1;
        if (yieldCommitted + worst > yieldFunded) return;
        yieldCommitted += uint64(worst);

        uint64 roundUp = (uint64(1) << CREDIT_BITS) - 1;
        euint64 paid = FHE.shr(FHE.add(FHE.mul(_active, uint64(growth)), roundUp), CREDIT_BITS);
        _creditIndex = FHE.allowThis(FHE.add(_creditIndex, uint64(growth)));
        _owed = FHE.allowThis(FHE.add(_owed, paid));
        _liquid = FHE.allowThis(FHE.add(_liquid, paid));
    }

    /// @dev No more than this can be earning. Deposits stop once `CAPACITY` is owed. The second `CAPACITY` is
    ///      room for exit costs credited after that, which would take over a hundred full runs to fill.
    function _mostActive() private view returns (uint256) {
        uint256 deposited = uint256(totalMoves) * MAX_DEPOSIT;
        uint256 most = 2 * uint256(CAPACITY);
        return (deposited < most ? deposited : most) + yieldCommitted;
    }

    /// @dev Splits fillRatio into what is paid and the exit cost described at `EXIT_COST_SHIFT`, in 1/4096ths. The
    ///      cost rounds down to zero when under 0.4% or over 99.2% of requests can be filled.
    function _splitFill(euint64 fillRatio) private returns (euint64 pay, euint64 cost) {
        euint32 fill = FHE.asEuint32(fillRatio);
        euint32 mild = FHE.sub(uint32(EncryptedRatio.ONE), fill);
        // Wraps when more than half is filled, but is not chosen then.
        euint32 deep = FHE.sub(uint32(2 * EncryptedRatio.ONE), FHE.shl(fill, 2));
        euint32 product = FHE.mul(fill, FHE.select(FHE.lt(fill, DEEP_SHORTAGE), deep, mild));
        euint32 kept = FHE.shr(product, EncryptedRatio.BITS + EXIT_COST_SHIFT);
        return (FHE.asEuint64(FHE.sub(fill, kept)), FHE.asEuint64(kept));
    }

    /// @dev Here and not in `seal`, which has little room left for encrypted work.
    function _takeReserve() private {
        _reserveTaken = true;
        if (reserveShare == 0) return;
        euint64 reserve = FHE.shr(FHE.mul(_owedAtSeal, uint64(reserveShare)), 8);
        _lockable = FHE.select(FHE.ge(_lockable, reserve), FHE.sub(_lockable, reserve), FHE.asEuint64(0));
    }

    function _isSolvent() private returns (ebool solvent) {
        euint64 held = _orZero(asset.confidentialBalanceOf(address(this)));
        // Money set aside for interest must not hide a gap in what holders are owed.
        uint64 setAside = yieldFunded - yieldCommitted;
        solvent = FHE.allowThis(FHE.ge(held, FHE.add(FHE.add(_owed, _surplus), setAside)));
        FHE.makePubliclyDecryptable(solvent);
    }

    /// @dev Depositors see whether their deposit was accepted, so that answer must not depend on anyone else's
    ///      amount in the open epoch. Comparing with the live total would let a large depositor read it bit by
    ///      bit. Each move reserves room for a full-size deposit instead, using only the public move count and
    ///      the total at the last seal.
    function _pull(euint64 amount) private returns (euint64) {
        totalMoves++;
        uint64 reserved = ++currentMoves * MAX_DEPOSIT;
        bool open = reserved <= CAPACITY;
        ebool sized = FHE.le(amount, open ? MAX_DEPOSIT : 0);
        ebool roomy = FHE.le(_owedAtSeal, open ? CAPACITY - reserved : 0);
        euint64 accepted = FHE.select(FHE.and(sized, roomy), amount, FHE.asEuint64(0));
        FHE.allowTransient(accepted, address(asset));
        return asset.confidentialTransferFrom(msg.sender, address(this), accepted);
    }

    /// @dev Counts a wallet by its first move of the epoch only. Someone who sends a blank move first and
    ///      withdraws later is left out, which can hide a total but never expose one.
    function _countWallet(euint64 received, euint64 queued) private {
        currentCrowd++;
        _joiners = FHE.allowThis(FHE.add(_joiners, FHE.asEuint32(FHE.gt(received, 0))));
        _leavers = FHE.allowThis(FHE.add(_leavers, FHE.asEuint32(FHE.gt(queued, 0))));
    }

    /// @dev Replaces totals over too few people with zero before anyone may read them. The manager plans
    ///      liquidity from these only: a live balance would expose each deposit as a difference.
    function _showTotals(Epoch storage e) private {
        ebool enoughLeft = FHE.ge(_leavers, minCrowd);
        ebool enoughJoined = FHE.ge(_joiners, minCrowd);
        e.requested = FHE.allowThis(FHE.select(enoughLeft, e.requested, FHE.asEuint64(0)));
        e.paid = FHE.allowThis(FHE.select(enoughLeft, e.paid, FHE.asEuint64(0)));
        e.liquidAfter = FHE.allowThis(FHE.select(enoughJoined, e.liquidAfter, FHE.asEuint64(0)));
        FHE.allow(e.requested, manager);
        FHE.allow(e.paid, manager);
        FHE.allow(e.liquidAfter, manager);
    }

    function _setPosition(Holder storage h, address holder, euint64 value) private {
        h.position = FHE.allowThis(value);
        FHE.allow(value, holder);
    }

    function _setRequested(Holder storage h, address holder, euint64 value) private {
        h.requested = FHE.allowThis(value);
        FHE.allow(value, holder);
    }

    function _orZero(euint64 value) private returns (euint64) {
        return FHE.isInitialized(value) ? value : FHE.asEuint64(0);
    }
}
