import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import * as FacadeAPI from "@/lib/api";
import * as SocialAPI from "@/lib/api/social";
import { RESERVED_USERNAMES } from "@/lib/validation";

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

  it("verifies /friends hub, /u/[username] showcase, and navigation wiring", () => {
    const friendsPage = path.resolve(__dirname, "../app/friends/page.tsx");
    const publicProfilePage = path.resolve(__dirname, "../app/u/[username]/page.tsx");
    const showcasePath = path.resolve(__dirname, "../components/social/PublicProfileShowcase.tsx");
    const hubPath = path.resolve(__dirname, "../components/social/FriendsHubView.tsx");
    const followBtnPath = path.resolve(__dirname, "../components/social/FollowButton.tsx");
    const sidebarPath = path.resolve(__dirname, "../components/Sidebar.tsx");
    const mobileNavPath = path.resolve(__dirname, "../components/MobileNav.tsx");
    const profilePagePath = path.resolve(__dirname, "../app/profile/page.tsx");

    for (const file of [
      friendsPage,
      publicProfilePage,
      showcasePath,
      hubPath,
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
      "Study Match",
      "Currently Learning",
      "Streak",
      "savePlaylist",
      "nudgeFriend",
    ]) {
      assert.ok(showcaseSrc.includes(section), `PublicProfileShowcase must support ${section}`);
    }

    const hubSrc = fs.readFileSync(hubPath, "utf-8");
    for (const feature of ["Mutual Friends", "Following", "Followers", "Streak Leaderboard", "discoverPeers"]) {
      assert.ok(hubSrc.includes(feature), `FriendsHubView must include ${feature}`);
    }

    const sidebarSrc = fs.readFileSync(sidebarPath, "utf-8");
    const mobileNavSrc = fs.readFileSync(mobileNavPath, "utf-8");
    assert.ok(sidebarSrc.includes('href: "/friends"'), "Sidebar must link to /friends");
    assert.ok(mobileNavSrc.includes('href: "/friends"'), "MobileNav must link to /friends");

    const profileSrc = fs.readFileSync(profilePagePath, "utf-8");
    assert.ok(profileSrc.includes("fetchFriendsHub"), "Profile page must load real follower/following counts");
    assert.ok(profileSrc.includes("updateSocialPrivacySettings"), "Profile settings must persist social privacy toggles");
  });
});
