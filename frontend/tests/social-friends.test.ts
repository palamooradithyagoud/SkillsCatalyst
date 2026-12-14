import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import * as FacadeAPI from "@/lib/api";
import * as SocialAPI from "@/lib/api/social";
import { RESERVED_USERNAMES, deriveDisplayHandle } from "@/lib/validation";

describe("Social Friends, Public Profile (/u/[username]) & Privacy Controls", () => {
  it("preserves export parity between facade and social API module", () => {
    assert.strictEqual(FacadeAPI.fetchFriendsHub, SocialAPI.fetchFriendsHub);
    assert.strictEqual(FacadeAPI.discoverPeers, SocialAPI.discoverPeers);
    assert.strictEqual(FacadeAPI.fetchPublicProfile, SocialAPI.fetchPublicProfile);
    assert.strictEqual(FacadeAPI.followUser, SocialAPI.followUser);
    assert.strictEqual(FacadeAPI.unfollowUser, SocialAPI.unfollowUser);
    assert.strictEqual(FacadeAPI.nudgeFriend, SocialAPI.nudgeFriend);
    assert.strictEqual(FacadeAPI.fetchSocialPrivacySettings, SocialAPI.fetchSocialPrivacySettings);
    assert.strictEqual(FacadeAPI.updateSocialPrivacySettings, SocialAPI.updateSocialPrivacySettings);
  });

  it("reserves 'friends' username to avoid route collisions", () => {
    assert.ok(RESERVED_USERNAMES.has("friends"), "RESERVED_USERNAMES must include 'friends'");
  });

  it("resolves claimed usernames cleanly and falls back deterministically for OAuth profiles", () => {
    assert.strictEqual(deriveDisplayHandle("aadhi_00", "Palamoor Adithya", "123456"), "aadhi_00");
    assert.strictEqual(
      deriveDisplayHandle(null, "Palamoor Adithya Goud", "9a80bd1f-24b2-4a8b-9019-3d294aa56b73"),
      "palamoor_adithya_goud"
    );
    assert.strictEqual(deriveDisplayHandle(null, "Admin", "9a80bd1f-24b2"), "learner_9a80bd");
  });

  it("verifies /friends hub, /u/[username] showcase, and navigation wiring", () => {
    const friendsPage = path.resolve(__dirname, "../app/friends/page.tsx");
    const publicProfilePage = path.resolve(__dirname, "../app/u/[username]/page.tsx");
    const showcasePath = path.resolve(__dirname, "../components/social/PublicProfileShowcase.tsx");
    const hubPath = path.resolve(__dirname, "../components/social/FriendsHubView.tsx");
    const leaderboardPath = path.resolve(__dirname, "../components/social/LeaderboardBoard.tsx");
    const idCardPath = path.resolve(__dirname, "../components/social/InteractiveIdCard.tsx");
    const recommendedStripPath = path.resolve(__dirname, "../components/social/RecommendedFriendsStrip.tsx");
    const dashboardPagePath = path.resolve(__dirname, "../app/dashboard/page.tsx");
    const focusCityPath = path.resolve(__dirname, "../components/ui/focus-city.tsx");
    const analyticsPagePath = path.resolve(__dirname, "../app/analytics/page.tsx");
    const followBtnPath = path.resolve(__dirname, "../components/social/FollowButton.tsx");
    const sidebarPath = path.resolve(__dirname, "../components/Sidebar.tsx");
    const mobileNavPath = path.resolve(__dirname, "../components/MobileNav.tsx");
    const profilePagePath = path.resolve(__dirname, "../app/profile/page.tsx");

    for (const file of [
      friendsPage,
      publicProfilePage,
      showcasePath,
      hubPath,
      leaderboardPath,
      idCardPath,
      recommendedStripPath,
      dashboardPagePath,
      focusCityPath,
      analyticsPagePath,
      followBtnPath,
      sidebarPath,
      mobileNavPath,
      profilePagePath,
    ]) {
      assert.ok(fs.existsSync(file), `Expected file to exist: ${file}`);
    }

    const showcaseSrc = fs.readFileSync(showcasePath, "utf-8");
    for (const section of [
      "Saved Videos",
      "Questions Solved",
      "Coding Profiles",
      "LeetCode Total",
      "Easy",
      "Medium",
      "Hard",
      "Aptitude",
      "Reasoning",
      "Verbal Ability",
      "Study Match",
      "Currently Learning",
      "Streak",
      "savePlaylist",
      "nudgeFriend",
    ]) {
      assert.ok(showcaseSrc.includes(section), `PublicProfileShowcase must support ${section}`);
    }

    const leetcodePos = showcaseSrc.indexOf("LeetCode Total");
    const prepPos = showcaseSrc.indexOf("Verbal Ability");
    assert.ok(leetcodePos !== -1 && prepPos !== -1 && leetcodePos < prepPos, "LeetCode breakdown must render before Aptitude/Reasoning/Verbal Ability");
    const hubSrc = fs.readFileSync(hubPath, "utf-8");
    const leaderboardSrc = fs.readFileSync(leaderboardPath, "utf-8");
    const idCardSrc = fs.readFileSync(idCardPath, "utf-8");
    const recommendedSrc = fs.readFileSync(recommendedStripPath, "utf-8");
    const dashboardSrc = fs.readFileSync(dashboardPagePath, "utf-8");
    const focusCitySrc = fs.readFileSync(focusCityPath, "utf-8");
    const analyticsSrc = fs.readFileSync(analyticsPagePath, "utf-8");
    for (const fileSrc of [showcaseSrc, hubSrc, leaderboardSrc, idCardSrc, recommendedSrc, focusCitySrc]) {
      assert.ok(!fileSrc.includes("backdrop-blur"), "Social & FocusCity components must not use glass backdrop-blur backgrounds");
      assert.ok(!fileSrc.includes("bg-black/40"), "Social components must use solid surfaces instead of translucent dark glass");
      assert.ok(!fileSrc.includes("bg-white/["), "Social components must use solid surfaces instead of translucent white glass");
    }

    assert.ok(dashboardSrc.includes("RecommendedFriendsStrip"), "Dashboard must render RecommendedFriendsStrip below TechNews");
    assert.ok(
      recommendedSrc.includes("fetchRecommendedPeers") &&
        recommendedSrc.includes("overflow-x-auto") &&
        recommendedSrc.includes('tone="neutral"') &&
        recommendedSrc.includes("borderless={true}") &&
        recommendedSrc.includes("bg-[#D5FF38]") &&
        recommendedSrc.includes("Follow") &&
        recommendedSrc.includes("mutuals") &&
        !recommendedSrc.includes("border-"),
      "RecommendedFriendsStrip must render a borderless horizontal side-scroll card carousel with neutral profile, mutuals/skills subtitle, and flat Acid Lime Follow CTA"
    );

    assert.ok(analyticsSrc.includes("FocusCity") && analyticsSrc.includes("fetchPracticeFocusActivity"), "Analytics page must render FocusCity with real practice focus history");
    assert.ok(showcaseSrc.includes("FocusCity") && showcaseSrc.includes("focus_days"), "PublicProfileShowcase must embed peer FocusCity activity");
    for (const cat of ["Aptitude", "Reasoning", "Verbal Ability"]) {
      assert.ok(focusCitySrc.includes(cat), `FocusCity must support ${cat} category filter`);
    }

    for (const feature of ["Mutual Friends", "Following", "Followers", "Streak Leaderboard", "discoverPeers", "deriveDisplayHandle", "View Profile", "items-center text-center", "LeaderboardBoard"]) {
      assert.ok(hubSrc.includes(feature), `FriendsHubView must include ${feature}`);
    }
    const lbTabPos = hubSrc.indexOf('{ id: "leaderboard"');
    const discTabPos = hubSrc.indexOf('{ id: "discover"');
    assert.ok(lbTabPos !== -1 && discTabPos !== -1 && lbTabPos < discTabPos, "FriendsHubView must list Streak Leaderboard tab first");
    assert.ok(hubSrc.includes('initialTab = "leaderboard"'), "FriendsHubView must default to leaderboard tab");
    const friendsPageSrc = fs.readFileSync(friendsPage, "utf-8");
    assert.ok(friendsPageSrc.includes('|| "leaderboard"'), "FriendsPage must default route to leaderboard tab");
    const appShellPath = path.resolve(__dirname, "../components/AppShell.tsx");
    const appShellSrc = fs.readFileSync(appShellPath, "utf-8");
    assert.ok(appShellSrc.includes("overflow-x-clip") && !appShellSrc.includes("overflow-y-auto overflow-x-hidden"), "AppShell main container must use overflow-x-clip so sticky leaderboard ID card pins on scroll");

    for (const feature of ["#F5B301", "#B4BBC6", "#D08A4E", "Solved Qs", "InteractiveIdCard", "IntersectionObserver", "Scroll to top", "useReducedMotion", "scaleY"]) {
      assert.ok(leaderboardSrc.includes(feature), `LeaderboardBoard must include Podium, Auto-Paging, Sticky Card & InteractiveIdCard feature ${feature}`);
    }
    assert.ok(
      !leaderboardSrc.includes("Total XP") &&
        !leaderboardSrc.includes("Level ") &&
        !idCardSrc.includes("XP") &&
        !idCardSrc.includes("Level "),
      "LeaderboardBoard and InteractiveIdCard must omit XP and Level displays until redesigned"
    );
    for (const feature of ["dragSnapToOrigin", "rotateY", "Flip ID", "Open Public Card"]) {
      assert.ok(idCardSrc.includes(feature), `InteractiveIdCard must implement 3D lanyard physics/flip feature ${feature}`);
    }
    assert.ok(showcaseSrc.includes("deriveDisplayHandle"), "PublicProfileShowcase must always resolve display handle under full name");
    assert.ok(
      !showcaseSrc.includes('id: "projects"') &&
        !showcaseSrc.includes("Projects Showcase") &&
        !showcaseSrc.includes(">Message<"),
      "PublicProfileShowcase must omit Projects tab/section and Message button in Friends view"
    );

    const sidebarSrc = fs.readFileSync(sidebarPath, "utf-8");
    const mobileNavSrc = fs.readFileSync(mobileNavPath, "utf-8");
    const dockPath = path.resolve(__dirname, "../components/dashboard/DashboardMobileDock.tsx");
    const dockSrc = fs.readFileSync(dockPath, "utf-8");
    assert.ok(sidebarSrc.includes('href: "/friends"'), "Sidebar must link to /friends");
    assert.ok(mobileNavSrc.includes('href: "/friends"'), "MobileNav must link to /friends");
    const exploreIdx = dockSrc.indexOf('{ id: "explore"');
    const friendsIdx = dockSrc.indexOf('{ id: "friends"');
    assert.ok(exploreIdx !== -1 && friendsIdx > exploreIdx && dockSrc.includes('url: "/friends"'), "DashboardMobileDock must place Friends after Explore");

    const profileSrc = fs.readFileSync(profilePagePath, "utf-8");
    assert.ok(profileSrc.includes("fetchFriendsHub"), "Profile page must load real follower/following counts");
    assert.ok(profileSrc.includes("updateSocialPrivacySettings"), "Profile settings must persist social privacy toggles");
  });
});
