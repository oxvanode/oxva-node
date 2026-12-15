// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
}

/// @title Oxva monthly rewards (v2: an amount per wallet)
/// @notice Every month eligible Oxva wallets can claim USDG in proportion to the hours their nodes were counted
/// online, up to a full amount. The owner funds the pool; the poster publishes a month's list (wallet + amount)
/// once; wallets claim. Nobody but a listed wallet can move credited USDG: the owner can only take back what is
/// not owed. No single credit can exceed `maxEach`, and a list holds at most `maxWinners` wallets.
contract OxvaRewards {
    IERC20 public immutable usdg;
    address public owner;
    address public poster;
    /// the most USDG one wallet can be credited for one month (USDG has 6 decimals: 30_000_000 = 30 USDG)
    uint256 public maxEach;
    uint256 public maxWinners;
    /// USDG credited to wallets and not yet claimed
    uint256 public owed;
    mapping(address => uint256) public credit;
    /// month as YYYYMM, e.g. 202612
    mapping(uint32 => bool) public published;

    event Published(uint32 indexed month, uint256 winners, uint256 total);
    event Claimed(address indexed winner, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event OwnerSet(address indexed owner);
    event PosterSet(address indexed poster);
    event TermsSet(uint256 maxEach, uint256 maxWinners);

    error NotOwner();
    error NotPoster();
    error BadMonth();
    error AlreadyPublished();
    error TooManyWinners();
    error NotSorted();
    error LengthMismatch();
    error BadAmount();
    error PoolTooSmall(uint256 need, uint256 have);
    error NothingToClaim();
    error MoreThanFree();
    error TransferFailed();
    error ZeroAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(IERC20 usdg_, uint256 maxEach_, uint256 maxWinners_) {
        if (address(usdg_) == address(0)) revert ZeroAddress();
        usdg = usdg_;
        owner = msg.sender;
        poster = msg.sender;
        maxEach = maxEach_;
        maxWinners = maxWinners_;
        emit OwnerSet(msg.sender);
        emit PosterSet(msg.sender);
        emit TermsSet(maxEach_, maxWinners_);
    }

    /// @notice Credit one month's list. Addresses must be strictly ascending (no repeats), every amount above
    /// zero and at most `maxEach`, and the pool must already hold enough USDG for every credit, so a published
    /// reward can always be claimed.
    function publish(uint32 month, address[] calldata winners, uint256[] calldata amounts) external {
        if (msg.sender != poster) revert NotPoster();
        uint32 m = month % 100;
        if (month < 202501 || month > 209912 || m == 0 || m > 12) revert BadMonth();
        if (published[month]) revert AlreadyPublished();
        uint256 n = winners.length;
        if (n > maxWinners) revert TooManyWinners();
        if (amounts.length != n) revert LengthMismatch();
        uint256 cap = maxEach;
        uint256 total;
        address prev;
        for (uint256 i; i < n; ++i) {
            address w = winners[i];
            uint256 a = amounts[i];
            if (w <= prev) revert NotSorted(); // also rejects address(0)
            if (a == 0 || a > cap) revert BadAmount();
            credit[w] += a;
            total += a;
            prev = w;
        }
        uint256 need = owed + total;
        uint256 have = usdg.balanceOf(address(this));
        if (have < need) revert PoolTooSmall(need, have);
        owed = need;
        published[month] = true;
        emit Published(month, n, total);
    }

    function claim() external {
        uint256 a = credit[msg.sender];
        if (a == 0) revert NothingToClaim();
        credit[msg.sender] = 0;
        owed -= a;
        _send(msg.sender, a);
        emit Claimed(msg.sender, a);
    }

    /// @notice USDG in the pool that is not owed to anyone
    function free() public view returns (uint256) {
        uint256 b = usdg.balanceOf(address(this));
        return b > owed ? b - owed : 0;
    }

    function withdraw(address to, uint256 a) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (a > free()) revert MoreThanFree();
        _send(to, a);
        emit Withdrawn(to, a);
    }

    function setTerms(uint256 maxEach_, uint256 maxWinners_) external onlyOwner {
        maxEach = maxEach_;
        maxWinners = maxWinners_;
        emit TermsSet(maxEach_, maxWinners_);
    }

    function setPoster(address p) external onlyOwner {
        if (p == address(0)) revert ZeroAddress();
        poster = p;
        emit PosterSet(p);
    }

    function setOwner(address o) external onlyOwner {
        if (o == address(0)) revert ZeroAddress();
        owner = o;
        emit OwnerSet(o);
    }

    function _send(address to, uint256 a) private {
        (bool ok, bytes memory r) = address(usdg).call(abi.encodeCall(IERC20.transfer, (to, a)));
        if (!ok || (r.length != 0 && !abi.decode(r, (bool)))) revert TransferFailed();
    }
}
