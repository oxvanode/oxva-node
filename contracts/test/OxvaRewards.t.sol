// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {OxvaRewards, IERC20} from "../src/OxvaRewards.sol";

interface Vm {
    function prank(address) external;
    function expectRevert(bytes calldata) external;
    function expectRevert(bytes4) external;
}

contract MockUSDG {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 a) external { balanceOf[to] += a; }
    function transfer(address to, uint256 a) external returns (bool) {
        require(balanceOf[msg.sender] >= a, "balance");
        balanceOf[msg.sender] -= a;
        balanceOf[to] += a;
        return true;
    }
}

contract OxvaRewardsTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    MockUSDG usdg;
    OxvaRewards r;
    address constant A = address(0xA1);
    address constant B = address(0xB2);
    address constant C = address(0xC3);

    function setUp() public {
        usdg = new MockUSDG();
        r = new OxvaRewards(IERC20(address(usdg)), 2_000_000, 50);
    }

    function list2() internal pure returns (address[] memory w) {
        w = new address[](2);
        w[0] = A; w[1] = B;
    }

    function test_publish_and_claim() public {
        usdg.mint(address(r), 100_000_000);
        r.publish(202612, list2());
        require(r.credit(A) == 2_000_000 && r.credit(B) == 2_000_000, "credits");
        require(r.owed() == 4_000_000, "owed");
        require(r.free() == 96_000_000, "free");
        vm.prank(A);
        r.claim();
        require(usdg.balanceOf(A) == 2_000_000 && r.credit(A) == 0 && r.owed() == 2_000_000, "claimed");
        vm.prank(A);
        vm.expectRevert(OxvaRewards.NothingToClaim.selector);
        r.claim();
    }

    function test_credits_add_up_over_months() public {
        usdg.mint(address(r), 100_000_000);
        r.publish(202612, list2());
        r.publish(202701, list2());
        require(r.credit(A) == 4_000_000, "two months");
    }

    function test_month_only_once() public {
        usdg.mint(address(r), 100_000_000);
        r.publish(202612, list2());
        vm.expectRevert(OxvaRewards.AlreadyPublished.selector);
        r.publish(202612, list2());
    }

    function test_pool_must_cover_credits() public {
        usdg.mint(address(r), 3_000_000);
        vm.expectRevert(abi.encodeWithSelector(OxvaRewards.PoolTooSmall.selector, 4_000_000, 3_000_000));
        r.publish(202612, list2());
    }

    function test_unsorted_or_repeated_rejected() public {
        usdg.mint(address(r), 100_000_000);
        address[] memory w = new address[](2);
        w[0] = B; w[1] = A;
        vm.expectRevert(OxvaRewards.NotSorted.selector);
        r.publish(202612, w);
        w[0] = A; w[1] = A;
        vm.expectRevert(OxvaRewards.NotSorted.selector);
        r.publish(202612, w);
        w[0] = address(0); w[1] = A;
        vm.expectRevert(OxvaRewards.NotSorted.selector);
        r.publish(202612, w);
    }

    function test_too_many_winners() public {
        usdg.mint(address(r), 1_000_000_000);
        r.setTerms(2_000_000, 1);
        vm.expectRevert(OxvaRewards.TooManyWinners.selector);
        r.publish(202612, list2());
    }

    function test_bad_month() public {
        usdg.mint(address(r), 100_000_000);
        vm.expectRevert(OxvaRewards.BadMonth.selector);
        r.publish(202613, list2());
        vm.expectRevert(OxvaRewards.BadMonth.selector);
        r.publish(2026, list2());
    }

    function test_only_poster_publishes() public {
        usdg.mint(address(r), 100_000_000);
        vm.prank(C);
        vm.expectRevert(OxvaRewards.NotPoster.selector);
        r.publish(202612, list2());
        r.setPoster(C);
        vm.prank(C);
        r.publish(202612, list2());
    }

    function test_owner_cannot_take_owed_usdg() public {
        usdg.mint(address(r), 5_000_000);
        r.publish(202612, list2());
        vm.expectRevert(OxvaRewards.MoreThanFree.selector);
        r.withdraw(C, 2_000_000);
        r.withdraw(C, 1_000_000);
        require(usdg.balanceOf(C) == 1_000_000, "free part out");
        vm.prank(A);
        r.claim();
        vm.prank(B);
        r.claim();
        require(usdg.balanceOf(address(r)) == 0, "all paid");
    }

    function test_only_owner_admin() public {
        vm.prank(C);
        vm.expectRevert(OxvaRewards.NotOwner.selector);
        r.withdraw(C, 0);
        vm.prank(C);
        vm.expectRevert(OxvaRewards.NotOwner.selector);
        r.setTerms(1, 1);
        vm.prank(C);
        vm.expectRevert(OxvaRewards.NotOwner.selector);
        r.setPoster(C);
        vm.prank(C);
        vm.expectRevert(OxvaRewards.NotOwner.selector);
        r.setOwner(C);
    }
}
