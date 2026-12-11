// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
}

/// @title Oxva monthly rewards
/// @notice Every month a fixed number of winners (the top eligible Oxva wallets) can each claim the same
/// amount of USDG. The owner funds the pool; the poster publishes a month's winners once; winners claim.
/// Nobody but a winner can move credited USDG: the owner can only take back what is not owed to anyone.
contract OxvaRewards {
    IERC20 public immutable usdg;
    address public owner;
    address public poster;
    /// USDG per winner (USDG has 6 decimals: 2_000_000 = 2 USDG)
    uint256 public amount;
    uint256 public maxWinners;
    /// USDG credited to winners and not yet claimed
    uint256 public owed;
    mapping(address => uint256) public credit;
    /// month as YYYYMM, e.g. 202612
    mapping(uint32 => bool) public published;

    event Published(uint32 indexed month, uint256 winners, uint256 each);
    event Claimed(address indexed winner, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event OwnerSet(address indexed owner);
    event PosterSet(address indexed poster);
    event TermsSet(uint256 amount, uint256 maxWinners);

    error NotOwner();
    error NotPoster();
    error BadMonth();
    error AlreadyPublished();
    error TooManyWinners();
    error NotSorted();
    error PoolTooSmall(uint256 need, uint256 have);
    error NothingToClaim();
    error MoreThanFree();
    error TransferFailed();
    error ZeroAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(IERC20 usdg_, uint256 amount_, uint256 maxWinners_) {
        if (address(usdg_) == address(0)) revert ZeroAddress();
        usdg = usdg_;
        owner = msg.sender;
        poster = msg.sender;
        amount = amount_;
        maxWinners = maxWinners_;
        emit OwnerSet(msg.sender);
        emit PosterSet(msg.sender);
        emit TermsSet(amount_, maxWinners_);
    }

    /// @notice Credit one month's winners. Addresses must be strictly ascending (no repeats), and the pool must
    /// already hold enough USDG for every credit, so a published reward can always be claimed.
    function publish(uint32 month, address[] calldata winners) external {
        if (msg.sender != poster) revert NotPoster();
        uint32 m = month % 100;
        if (month < 202501 || month > 209912 || m == 0 || m > 12) revert BadMonth();
        if (published[month]) revert AlreadyPublished();
        uint256 n = winners.length;
        if (n > maxWinners) revert TooManyWinners();
        uint256 each = amount;
        uint256 need = owed + each * n;
        uint256 have = usdg.balanceOf(address(this));
        if (have < need) revert PoolTooSmall(need, have);
        address prev;
        for (uint256 i; i < n; ++i) {
            address w = winners[i];
            if (w <= prev) revert NotSorted(); // also rejects address(0)
            credit[w] += each;
            prev = w;
        }
        owed = need;
        published[month] = true;
        emit Published(month, n, each);
    }

    function claim() external {
        uint256 a = credit[msg.sender];
        if (a == 0) revert NothingToClaim();
        credit[msg.sender] = 0;
        owed -= a;
        _send(msg.sender, a);
        emit Claimed(msg.sender, a);
    }

    /// @notice USDG in the pool that is not owed to any winner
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

    function setTerms(uint256 amount_, uint256 maxWinners_) external onlyOwner {
        amount = amount_;
        maxWinners = maxWinners_;
        emit TermsSet(amount_, maxWinners_);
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
