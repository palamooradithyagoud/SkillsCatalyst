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
    for (const fileSrc of [showcaseSrc, fs.readFileSync(hubPath, "utf-8")]) {
      assert.ok(!fileSrc.includes("backdrop-blur"), "Social components must not use glass backdrop-blur backgrounds");
      assert.ok(!fileSrc.includes("bg-black/40"), "Social components must use solid surfaces instead of translucent dark glass");
      assert.ok(!fileSrc.includes("bg-white/["), "Social components must use solid surfaces instead of translucent white glass");
    }

    const hubSrc = fs.readFileSync(hubPath, "utf-8");
    for (const feature of ["Mutual Friends", "Following", "Followers", "Streak Leaderboard", "discoverPeers", "deriveDisplayHandle"]) {
      assert.ok(hubSrc.includes(feature), `FriendsHubView must include ${feature}`);
    }
    assert.ok(showcaseSrc.includes("deriveDisplayHandle"), "PublicProfileShowcase must always resolve display handle under full name");

    const sidebarSrc = fs.readFileSync(sidebarPath, "utf-8");
    const mobileNavSrc = fs.readFileSync(mobileNavPath, "utf-8");
    assert.ok(sidebarSrc.includes('href: "/friends"'), "Sidebar must link to /friends");
    assert.ok(mobileNavSrc.includes('href: "/friends"'), "MobileNav must link to /friends");

    const profileSrc = fs.readFileSync(profilePagePath, "utf-8");
    assert.ok(profileSrc.includes("fetchFriendsHub"), "Profile page must load real follower/following counts");
    assert.ok(profileSrc.includes("updateSocialPrivacySettings"), "Profile settings must persist social privacy toggles");
  });
});
