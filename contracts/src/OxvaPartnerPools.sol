// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}

/// @title Oxva partner pools
/// @notice A partner project puts its own reward pool into Oxva, on top of the rewards Oxva pays.
///  1. The Oxva owner opens a pool: partner wallet, token, length in days, and the most one wallet can get.
///     These terms never change.
///  2. The partner funds it once. The pool starts at the next UTC midnight. Until then the partner can cancel.
///  3. While it runs nobody can take tokens out.
///  4. After it ends the poster publishes the list (wallet + amount) once. Listed wallets claim, with no deadline.
///  5. What was not given out goes back to the partner. If no list is published within `GRACE` after the end,
///     the partner takes the whole pool back.
/// Trust: no function moves a pool's tokens to the Oxva owner, but the list is worked out off chain from node
/// hours, so wallets and partners trust the poster (by default the owner) for who is on it. The contract limits
/// each amount and the sum, and the list is public.
/// Tokens: one that takes a fee on transfer is refused. Do not open a pool for a token that changes balances on its
/// own, or that the partner itself can pause or block: claims would stop for as long as the token does.
contract OxvaPartnerPools {
    enum Status { None, Open, Funded, Published, Closed }

    struct Pool {
        address partner;
        uint16 numDays;
        uint16 capBps; // the most one wallet can get, in 1/100 of a percent of the pool
        Status status;
        address token;
        address poster; // fixed when the pool is opened: a later change of poster does not touch it
        uint40 start;
        uint40 end;
        uint256 funded;
        uint256 given; // the sum of the published list
        uint256 claimed;
    }

    uint256 public constant GRACE = 14 days;
    uint256 public constant MAX_DAYS = 90;
    uint256 public constant MAX_WALLETS = 500;

    address public owner;
    address public pendingOwner;
    address public poster;
    uint256 public count;
    mapping(uint256 => Pool) private _pools;
    mapping(uint256 => mapping(address => uint256)) public credit;
    uint256 private _lock = 1;

    event Opened(uint256 indexed id, address indexed partner, address indexed token, uint256 numDays, uint256 capBps);
    event Funded(uint256 indexed id, uint256 amount, uint256 start, uint256 end);
    event Published(uint256 indexed id, uint256 wallets, uint256 total);
    event Claimed(uint256 indexed id, address indexed wallet, uint256 amount);
    event Returned(uint256 indexed id, address indexed partner, uint256 amount);
    event PartnerSet(uint256 indexed id, address indexed partner);
    event Closed(uint256 indexed id);
    event OwnerSet(address indexed owner);
    event OwnerOffered(address indexed to);
    event PosterSet(address indexed poster);

    error NotOwner();
    error NotPoster();
    error NotPartner();
    error BadTerms();
    error BadStatus();
    error TooEarly();
    error TooLate();
    error BadAmount();
    error FeeToken();
    error TooManyWallets();
    error LengthMismatch();
    error NotSorted();
    error PoolTooSmall(uint256 need, uint256 have);
    error NothingToClaim();
    error TransferFailed();
    error ZeroAddress();
    error Reentered();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier guarded() {
        if (_lock != 1) revert Reentered();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor() {
        owner = msg.sender;
        poster = msg.sender;
        emit OwnerSet(msg.sender);
        emit PosterSet(msg.sender);
    }

    // ------------------------------------------------------------- owner

    function open(address partner, address token, uint16 numDays, uint16 capBps) external onlyOwner returns (uint256 id) {
        if (partner == address(0)) revert ZeroAddress();
        if (token.code.length == 0) revert BadTerms();
        if (numDays == 0 || numDays > MAX_DAYS || capBps == 0 || capBps > 10_000) revert BadTerms();
        id = ++count;
        Pool storage p = _pools[id];
        p.partner = partner;
        p.token = token;
        p.poster = poster;
        p.numDays = numDays;
        p.capBps = capBps;
        p.status = Status.Open;
        emit Opened(id, partner, token, numDays, capBps);
    }

    /// @notice Drop a pool that was opened and never funded.
    function drop(uint256 id) external onlyOwner {
        Pool storage p = _pools[id];
        if (p.status != Status.Open) revert BadStatus();
        p.status = Status.Closed;
        emit Closed(id);
    }

    /// @notice Who publishes lists of pools opened from now on.
    function setPoster(address to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        poster = to;
        emit PosterSet(to);
    }

    /// @notice Hand the owner role over; it moves only when the new owner accepts.
    function offerOwner(address to) external onlyOwner {
        pendingOwner = to;
        emit OwnerOffered(to);
    }

    function acceptOwner() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        owner = msg.sender;
        pendingOwner = address(0);
        emit OwnerSet(msg.sender);
    }

    // ----------------------------------------------------------- partner

    /// @notice The partner puts the whole pool in, once (approve this contract first). It starts at the next UTC
    /// midnight and runs `numDays` days.
    function fund(uint256 id, uint256 amount) external guarded {
        Pool storage p = _pools[id];
        if (msg.sender != p.partner) revert NotPartner();
        if (p.status != Status.Open) revert BadStatus();
        if (amount == 0 || amount > type(uint256).max / 10_000) revert BadAmount();
        uint256 start = (block.timestamp / 1 days + 1) * 1 days;
        uint256 end = start + uint256(p.numDays) * 1 days;
        p.status = Status.Funded;
        p.funded = amount;
        p.start = uint40(start);
        p.end = uint40(end);
        IERC20 t = IERC20(p.token);
        uint256 had = t.balanceOf(address(this));
        _call(p.token, abi.encodeCall(IERC20.transferFrom, (msg.sender, address(this), amount)));
        if (t.balanceOf(address(this)) != had + amount) revert FeeToken();
        emit Funded(id, amount, start, end);
    }

    /// @notice Move the partner role of a pool to another wallet, e.g. before retiring the old one.
    function setPartner(uint256 id, address to) external {
        Pool storage p = _pools[id];
        if (msg.sender != p.partner) revert NotPartner();
        if (to == address(0)) revert ZeroAddress();
        p.partner = to;
        emit PartnerSet(id, to);
    }

    /// @notice What `takeBack` would return to the partner now.
    function returnable(uint256 id) public view returns (uint256) {
        Pool storage p = _pools[id];
        if (p.status == Status.Published) return p.funded - p.given;
        if (p.status != Status.Funded) return 0;
        return block.timestamp < p.start || block.timestamp > uint256(p.end) + GRACE ? p.funded : 0;
    }

    /// @notice The partner takes back: everything before the start; what was not given out once the list is
    /// published; or everything if no list came within `GRACE` after the end.
    function takeBack(uint256 id) external guarded {
        Pool storage p = _pools[id];
        if (msg.sender != p.partner) revert NotPartner();
        uint256 a = returnable(id);
        if (a == 0) revert NothingToClaim();
        p.status = Status.Closed; // credits of a published list stay claimable
        _pay(p.token, msg.sender, a);
        emit Returned(id, msg.sender, a);
        emit Closed(id);
    }

    // ------------------------------------------------------------ payout

    /// @notice The most one wallet can get from a pool.
    function capOf(uint256 id) public view returns (uint256) {
        Pool storage p = _pools[id];
        return p.funded * p.capBps / 10_000;
    }

    /// @notice Publish a finished pool's list, once. Addresses strictly ascending (no repeats).
    function publish(uint256 id, address[] calldata wallets, uint256[] calldata amounts) external {
        Pool storage p = _pools[id];
        if (msg.sender != p.poster) revert NotPoster();
        if (p.status != Status.Funded) revert BadStatus();
        if (block.timestamp < p.end) revert TooEarly();
        if (block.timestamp > uint256(p.end) + GRACE) revert TooLate();
        uint256 n = wallets.length;
        if (n > MAX_WALLETS) revert TooManyWallets();
        if (amounts.length != n) revert LengthMismatch();
        uint256 cap = capOf(id);
        uint256 total;
        address prev;
        for (uint256 i; i < n; ++i) {
            address w = wallets[i];
            uint256 a = amounts[i];
            if (w <= prev) revert NotSorted(); // also rejects address(0)
            if (a == 0 || a > cap) revert BadAmount();
            credit[id][w] = a;
            total += a;
            prev = w;
        }
        if (total > p.funded) revert PoolTooSmall(total, p.funded);
        p.given = total;
        p.status = Status.Published;
        emit Published(id, n, total);
    }

    function claim(uint256 id) external guarded {
        uint256 a = credit[id][msg.sender];
        if (a == 0) revert NothingToClaim();
        credit[id][msg.sender] = 0;
        Pool storage p = _pools[id];
        p.claimed += a;
        _pay(p.token, msg.sender, a);
        emit Claimed(id, msg.sender, a);
    }

    function pool(uint256 id) external view returns (Pool memory) {
        return _pools[id];
    }

    /// @dev The balance must fall by exactly `a`, so a token that starts to charge more cannot eat into the other
    /// pools of the same token.
    function _pay(address token, address to, uint256 a) private {
        uint256 had = IERC20(token).balanceOf(address(this));
        _call(token, abi.encodeCall(IERC20.transfer, (to, a)));
        if (IERC20(token).balanceOf(address(this)) != had - a) revert FeeToken();
    }

    function _call(address token, bytes memory data) private {
        (bool ok, bytes memory r) = token.call(data);
        if (!ok || (r.length != 0 && !abi.decode(r, (bool)))) revert TransferFailed();
    }
}
