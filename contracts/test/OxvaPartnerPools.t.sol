// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {OxvaPartnerPools as P, IERC20} from "../src/OxvaPartnerPools.sol";

interface Vm {
    function prank(address) external;
    function startPrank(address) external;
    function stopPrank() external;
    function warp(uint256) external;
    function expectRevert(bytes4) external;
    function expectRevert(bytes calldata) external;
    function envOr(string calldata, string calldata) external returns (string memory);
    function createSelectFork(string calldata) external returns (uint256);
    function load(address, bytes32) external view returns (bytes32);
    function store(address, bytes32, bytes32) external;
}

contract Token {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public outFee; // extra taken from the sender on transfer
    function setOutFee(uint256 f) external { outFee = f; }
    uint256 public fee; // percent kept on transferFrom
    P target; uint256 hitId; uint8 mode; // reentrancy: 1 claim, 2 takeBack
    function mint(address to, uint256 a) external { balanceOf[to] += a; }
    function setFee(uint256 f) external { fee = f; }
    function attack(P t, uint256 id, uint8 m) external { target = t; hitId = id; mode = m; }
    function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
    function transfer(address to, uint256 a) external returns (bool) { _move(msg.sender, to, a, 0); balanceOf[msg.sender] -= a * outFee / 100; _hit(); return true; }
    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        require(allowance[f][msg.sender] >= a, "allowance");
        allowance[f][msg.sender] -= a;
        _move(f, to, a, fee);
        return true;
    }
    function _move(address f, address to, uint256 a, uint256 cut) private {
        require(balanceOf[f] >= a, "balance");
        balanceOf[f] -= a;
        balanceOf[to] += a - a * cut / 100;
    }
    function _hit() private {
        if (mode == 1) target.claim(hitId);
        if (mode == 2) target.takeBack(hitId);
    }
}

contract OxvaPartnerPoolsTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    P c;
    Token t;
    address constant PARTNER = address(0x9A);
    address constant EVIL = address(0xE1);
    address constant A = address(0xA1);
    address constant B = address(0xB2);
    uint256 constant U = 1e6;
    uint256 constant T0 = 1_800_000_000;

    function setUp() public {
        vm.warp(T0);
        c = new P();
        t = new Token();
        t.mint(PARTNER, 1_000 * U);
    }

    function opened(uint16 d, uint16 cap) internal returns (uint256 id) { id = c.open(PARTNER, address(t), d, cap); }

    function funded(uint256 amt) internal returns (uint256 id) {
        id = opened(30, 2_000);
        pay(id, amt);
    }

    function pay(uint256 id, uint256 amt) internal {
        vm.startPrank(PARTNER);
        t.approve(address(c), amt);
        c.fund(id, amt);
        vm.stopPrank();
    }

    function two(uint256 a, uint256 b) internal pure returns (address[] memory w, uint256[] memory m) {
        w = new address[](2); m = new uint256[](2);
        w[0] = A; w[1] = B; m[0] = a; m[1] = b;
    }

    function publish(uint256 id, uint256 a, uint256 b) internal {
        (address[] memory w, uint256[] memory m) = two(a, b);
        c.publish(id, w, m);
    }

    function test_whole_life() public {
        uint256 id = funded(100 * U);
        P.Pool memory p = c.pool(id);
        require(p.start % 1 days == 0 && p.start > T0 && p.start <= T0 + 1 days, "starts at the next UTC midnight");
        require(p.end == p.start + 30 days && c.capOf(id) == 20 * U, "end and cap");
        vm.warp(p.end);
        publish(id, 20 * U, 5 * U);
        vm.prank(A); c.claim(id);
        require(t.balanceOf(A) == 20 * U, "A paid");
        vm.prank(PARTNER); c.takeBack(id);
        require(t.balanceOf(PARTNER) == 975 * U, "75 back to the partner");
        vm.warp(p.end + 400 days); // no deadline, also after the pool is closed
        vm.prank(B); c.claim(id);
        require(t.balanceOf(B) == 5 * U && t.balanceOf(address(c)) == 0, "B paid, nothing left");
    }

    function test_partner_cancels_before_start_only() public {
        uint256 id = funded(100 * U);
        uint256 s = c.pool(id).start;
        vm.warp(s);
        vm.prank(PARTNER); vm.expectRevert(P.NothingToClaim.selector); c.takeBack(id);
        vm.warp(s - 1);
        vm.prank(PARTNER); c.takeBack(id);
        require(t.balanceOf(PARTNER) == 1_000 * U, "all back");
        vm.prank(PARTNER); vm.expectRevert(P.NothingToClaim.selector); c.takeBack(id);
    }

    function test_partner_locked_while_running_and_until_grace_ends() public {
        uint256 id = funded(100 * U);
        uint256 e = c.pool(id).end;
        uint256[3] memory at = [e - 10 days, e, e + 14 days];
        for (uint256 i; i < 3; ++i) {
            vm.warp(at[i]);
            vm.prank(PARTNER); vm.expectRevert(P.NothingToClaim.selector); c.takeBack(id);
        }
        vm.warp(e + 14 days + 1);
        (address[] memory w, uint256[] memory m) = two(1, 1);
        vm.expectRevert(P.TooLate.selector); c.publish(id, w, m); // never both open at once
        vm.prank(PARTNER); c.takeBack(id);
        require(t.balanceOf(PARTNER) == 1_000 * U, "all back");
    }

    function test_publish_limits() public {
        uint256 id = funded(100 * U);
        (address[] memory w, uint256[] memory m) = two(U, U);
        vm.expectRevert(P.TooEarly.selector); c.publish(id, w, m);
        vm.warp(c.pool(id).end);
        vm.prank(EVIL); vm.expectRevert(P.NotPoster.selector); c.publish(id, w, m);
        m[0] = 20 * U + 1;
        vm.expectRevert(P.BadAmount.selector); c.publish(id, w, m);
        m[0] = 0;
        vm.expectRevert(P.BadAmount.selector); c.publish(id, w, m);
        m[0] = U; w[1] = A;
        vm.expectRevert(P.NotSorted.selector); c.publish(id, w, m);
        vm.expectRevert(P.LengthMismatch.selector); c.publish(id, w, new uint256[](1));
        vm.expectRevert(P.TooManyWallets.selector); c.publish(id, new address[](501), new uint256[](501));
        address[] memory w6 = new address[](6); uint256[] memory m6 = new uint256[](6);
        for (uint160 i; i < 6; ++i) { w6[i] = address(i + 1); m6[i] = 20 * U; }
        vm.expectRevert(abi.encodeWithSelector(P.PoolTooSmall.selector, 120 * U, 100 * U)); c.publish(id, w6, m6);
        publish(id, U, U);
        w[1] = B;
        vm.expectRevert(P.BadStatus.selector); c.publish(id, w, m); // once only
    }

    function test_only_the_partner_funds_once() public {
        uint256 id = opened(30, 2_000);
        t.mint(EVIL, 1);
        vm.startPrank(EVIL); t.approve(address(c), 1);
        vm.expectRevert(P.NotPartner.selector); c.fund(id, 1);
        vm.stopPrank();
        pay(id, 10 * U);
        vm.startPrank(PARTNER); t.approve(address(c), U);
        vm.expectRevert(P.BadStatus.selector); c.fund(id, U);
        vm.stopPrank();
        vm.expectRevert(P.BadStatus.selector); c.drop(id); // the owner cannot drop a funded pool
    }

    function test_fee_token_refused() public {
        t.setFee(3);
        uint256 id = opened(30, 2_000);
        vm.startPrank(PARTNER); t.approve(address(c), U);
        vm.expectRevert(P.FeeToken.selector); c.fund(id, U);
        vm.stopPrank();
    }

    function test_pools_of_one_token_stay_apart() public {
        uint256 a = funded(100 * U);
        uint256 b = funded(50 * U);
        uint256 e = c.pool(a).end;
        vm.warp(e);
        publish(a, 20 * U, 20 * U);
        vm.prank(A); vm.expectRevert(P.NothingToClaim.selector); c.claim(b);
        vm.prank(A); c.claim(a);
        vm.prank(A); vm.expectRevert(P.NothingToClaim.selector); c.claim(a);
        vm.prank(PARTNER); c.takeBack(a);
        require(t.balanceOf(address(c)) == 70 * U, "B's 20 and the whole second pool");
        publish(b, 10 * U, 10 * U);
        vm.prank(B); c.claim(a);
        vm.prank(B); c.claim(b);
        vm.prank(A); c.claim(b);
        vm.prank(PARTNER); c.takeBack(b);
        require(t.balanceOf(address(c)) == 0, "all out");
    }

    function test_reentrancy_gives_nothing_extra() public {
        uint256 id = funded(100 * U);
        vm.warp(c.pool(id).end);
        publish(id, 20 * U, 20 * U);
        t.attack(c, id, 1);
        vm.prank(A); vm.expectRevert(P.TransferFailed.selector); c.claim(id);
        t.attack(c, id, 2);
        vm.prank(PARTNER); vm.expectRevert(P.TransferFailed.selector); c.takeBack(id);
        t.attack(c, id, 0);
        vm.prank(A); c.claim(id);
        require(t.balanceOf(address(c)) == 80 * U, "exactly one claim");
    }

    function test_token_that_starts_charging_cannot_eat_another_pool() public {
        uint256 a = funded(100 * U);
        funded(100 * U);
        vm.warp(c.pool(a).end);
        publish(a, 20 * U, 20 * U);
        t.setOutFee(5);
        vm.prank(A); vm.expectRevert(P.FeeToken.selector); c.claim(a);
        vm.prank(PARTNER); vm.expectRevert(P.FeeToken.selector); c.takeBack(a);
        require(c.credit(a, A) == 20 * U && t.balanceOf(address(c)) == 200 * U, "credit kept, nothing lost");
        t.setOutFee(0);
        vm.prank(A); c.claim(a);
    }

    function test_new_poster_does_not_touch_open_pools() public {
        uint256 id = funded(100 * U);
        c.setPoster(EVIL);
        vm.warp(c.pool(id).end);
        (address[] memory w, uint256[] memory m) = two(U, U);
        vm.prank(EVIL); vm.expectRevert(P.NotPoster.selector); c.publish(id, w, m);
        c.publish(id, w, m);
    }

    function test_partner_role_moves_only_by_the_partner() public {
        uint256 id = funded(100 * U);
        vm.expectRevert(P.NotPartner.selector); c.setPartner(id, EVIL);
        vm.prank(PARTNER); c.setPartner(id, A);
        vm.prank(PARTNER); vm.expectRevert(P.NotPartner.selector); c.takeBack(id);
        vm.prank(A); c.takeBack(id);
        require(t.balanceOf(A) == 100 * U, "new partner wallet");
    }

    function test_absurd_amount_refused() public {
        uint256 id = opened(30, 2_000);
        vm.prank(PARTNER); vm.expectRevert(P.BadAmount.selector); c.fund(id, type(uint256).max / 9_999);
    }

    function test_roles() public {
        vm.startPrank(EVIL);
        vm.expectRevert(P.NotOwner.selector); c.open(EVIL, address(t), 1, 1);
        vm.expectRevert(P.NotOwner.selector); c.setPoster(EVIL);
        vm.expectRevert(P.NotOwner.selector); c.offerOwner(EVIL);
        vm.expectRevert(P.NotOwner.selector); c.acceptOwner();
        vm.stopPrank();
        c.offerOwner(A);
        require(c.owner() == address(this), "not yet");
        vm.prank(A); c.acceptOwner();
        require(c.owner() == A, "moved");
    }

    function test_bad_terms() public {
        vm.expectRevert(P.BadTerms.selector); c.open(PARTNER, address(t), 0, 1);
        vm.expectRevert(P.BadTerms.selector); c.open(PARTNER, address(t), 91, 1);
        vm.expectRevert(P.BadTerms.selector); c.open(PARTNER, address(t), 1, 10_001);
        vm.expectRevert(P.BadTerms.selector); c.open(PARTNER, address(0x1234), 1, 1);
        vm.expectRevert(P.ZeroAddress.selector); c.open(address(0), address(t), 1, 1);
    }

    /// Any amounts: either the list is refused, or everything that went in comes out, to the right people.
    function testFuzz_money_in_equals_money_out(uint96 amt, uint16 cap, uint96 a, uint96 b, bool partnerFirst) public {
        uint256 amount = uint256(amt) + 1;
        uint256 id = opened(30, uint16(uint256(cap) % 10_000 + 1));
        t.mint(PARTNER, amount);
        uint256 before = t.balanceOf(PARTNER);
        pay(id, amount);
        vm.warp(c.pool(id).end);
        uint256 m = c.capOf(id);
        uint256 x = m == 0 ? 0 : uint256(a) % m + 1;
        uint256 y = m == 0 ? 0 : uint256(b) % m + 1;
        if (m == 0 || x + y > amount) {
            vm.warp(uint256(c.pool(id).end) + 14 days + 1);
            vm.prank(PARTNER); c.takeBack(id);
            require(t.balanceOf(PARTNER) == before, "all back");
            return;
        }
        publish(id, x, y);
        if (partnerFirst && x + y < amount) { vm.prank(PARTNER); c.takeBack(id); }
        vm.prank(A); c.claim(id);
        vm.prank(B); c.claim(id);
        if (!partnerFirst && x + y < amount) { vm.prank(PARTNER); c.takeBack(id); }
        require(t.balanceOf(A) == x && t.balanceOf(B) == y, "wallets");
        require(t.balanceOf(PARTNER) == before - x - y && t.balanceOf(address(c)) == 0, "partner, nothing stuck");
    }

    // OXVA_FORK_RPC set: the same life with the real tokens on a copy of Robinhood Chain
    function test_fork_real_tokens() public {
        string memory rpc = vm.envOr("OXVA_FORK_RPC", string(""));
        if (bytes(rpc).length == 0) return;
        vm.createSelectFork(rpc);
        address[3] memory tokens = [0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168, 0x39dBED3a2bd333467115dE45665cC57F813C4571, 0x10775e5625502f56EE89c94F04D1dE5f8143b65B];
        address[3] memory whales = [0x8366a39CC670B4001A1121B8F6A443A643e40951, 0x8366a39CC670B4001A1121B8F6A443A643e40951, 0x8366a39CC670B4001A1121B8F6A443A643e40951];
        c = new P();
        for (uint256 i; i < 3; ++i) life(tokens[i], whales[i]);
    }

    function life(address token, address whale) internal {
        uint256 amt = IERC20(token).balanceOf(whale) / 1000;
        require(amt > 100, "the fork holder has none of this token");
        uint256 id = c.open(whale, token, 30, 2_000);
        vm.startPrank(whale);
        Token(token).approve(address(c), amt);
        c.fund(id, amt);
        vm.stopPrank();
        vm.warp(c.pool(id).end);
        uint256 m = c.capOf(id);
        address w1 = address(uint160(0xCAFE01)); address w2 = address(uint160(0xCAFE02));
        address[] memory w = new address[](2); uint256[] memory a = new uint256[](2);
        w[0] = w1; w[1] = w2; a[0] = m; a[1] = m / 2;
        c.publish(id, w, a);
        vm.prank(w1); c.claim(id);
        vm.prank(whale); c.takeBack(id);
        vm.prank(w2); c.claim(id);
        require(IERC20(token).balanceOf(w1) == m && IERC20(token).balanceOf(w2) == m / 2, "real token paid in full");
        require(IERC20(token).balanceOf(address(c)) == 0, "nothing stuck");
    }
}
