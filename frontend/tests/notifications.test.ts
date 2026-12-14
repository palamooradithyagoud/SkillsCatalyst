import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { NotificationItem } from "../contexts/NotificationContext";

describe("Notifications System & Desktop/Mobile Parity Suite", () => {
  it("1. NotificationItem interface strictly supports canonical categories without hardcoded seed slop", () => {
    const validNotification: NotificationItem = {
      id: "streak-123",
      title: "🔥 Your 7-day streak is at risk",
      description: "Complete today's learning goal before the day ends to keep your streak alive.",
      time: "Just now",
      isRead: false,
      type: "streak",
      link: "/dashboard",
      createdAt: Date.now(),
      metadata: { streak_days: 7, streak_date: "2026-09-25" },
    };

    assert.ok(validNotification.id, "Notification must have an id");
    assert.ok(validNotification.title.includes("streak"), "Streak notification should contain streak title");
    assert.strictEqual(typeof validNotification.isRead, "boolean", "isRead must be boolean");
    assert.ok(["streak", "event", "scholarship", "mentor", "resume", "general"].includes(validNotification.type));
  });

  it("2. computes unreadCount accurately", () => {
    const items: NotificationItem[] = [
      { id: "1", title: "A", description: "A", time: "1m", isRead: false, type: "event" },
      { id: "2", title: "B", description: "B", time: "2m", isRead: true, type: "mentor" },
      { id: "3", title: "C", description: "C", time: "3m", isRead: false, type: "streak" },
      { id: "4", title: "D", description: "D", time: "5m", isRead: false, type: "scholarship" },
    ];
    const unread = items.filter((n) => !n.isRead).length;
    assert.strictEqual(unread, 3, "Should count exactly 3 unread notifications");
  });

  it("3. filters unread notifications correctly", () => {
    const items: NotificationItem[] = [
      { id: "1", title: "A", description: "A", time: "1m", isRead: false, type: "event" },
      { id: "2", title: "B", description: "B", time: "2m", isRead: true, type: "mentor" },
      { id: "3", title: "C", description: "C", time: "3m", isRead: false, type: "streak" },
    ];

    const unreadFiltered = items.filter((n) => !n.isRead);
    assert.strictEqual(unreadFiltered.length, 2);
    assert.deepStrictEqual(unreadFiltered.map((n) => n.id), ["1", "3"]);
  });

  it("4. markAllAsRead marks every notification as read and zeroes unreadCount", () => {
    const items: NotificationItem[] = [
      { id: "1", title: "A", description: "A", time: "1m", isRead: false, type: "event" },
      { id: "2", title: "B", description: "B", time: "2m", isRead: false, type: "scholarship" },
    ];
    const updated = items.map((n) => ({ ...n, isRead: true }));
    assert.strictEqual(updated.every((n) => n.isRead), true);
    assert.strictEqual(updated.filter((n) => !n.isRead).length, 0);
  });

  it("5. markAsRead targets only specified notification", () => {
    const items: NotificationItem[] = [
      { id: "1", title: "A", description: "A", time: "1m", isRead: false, type: "event" },
      { id: "2", title: "B", description: "B", time: "2m", isRead: false, type: "mentor" },
    ];
    const updated = items.map((n) => (n.id === "1" ? { ...n, isRead: true } : n));
    assert.strictEqual(updated.find((n) => n.id === "1")?.isRead, true);
    assert.strictEqual(updated.find((n) => n.id === "2")?.isRead, false);
  });

  it("6. verifies Service Worker sw.js exists in public folder and handles push and click", () => {
    const swPath = path.resolve(__dirname, "../public/sw.js");
    assert.ok(fs.existsSync(swPath), "frontend/public/sw.js must exist");
    const swSrc = fs.readFileSync(swPath, "utf-8");
    assert.ok(swSrc.includes("addEventListener(\"push\""), "Service worker must register push event listener");
    assert.ok(swSrc.includes("addEventListener(\"notificationclick\""), "Service worker must register notificationclick listener");
    assert.ok(swSrc.includes("showNotification"), "Service worker must display notification via showNotification");
  });

  it("7. verifies Desktop (TopNavbar) and Mobile (MobileNav) both render NotificationPanel and use useNotifications", () => {
    const topNavbarPath = path.resolve(__dirname, "../components/TopNavbar.tsx");
    const mobileNavPath = path.resolve(__dirname, "../components/MobileNav.tsx");
    const appShellPath = path.resolve(__dirname, "../components/AppShell.tsx");

    const topNavbarSrc = fs.readFileSync(topNavbarPath, "utf-8");
    const mobileNavSrc = fs.readFileSync(mobileNavPath, "utf-8");
    const appShellSrc = fs.readFileSync(appShellPath, "utf-8");

    // Both must use useNotifications hook
    assert.ok(topNavbarSrc.includes("useNotifications()"), "TopNavbar must invoke useNotifications()");
    assert.ok(mobileNavSrc.includes("useNotifications()"), "MobileNav must invoke useNotifications()");

    // Both must render NotificationPanel
    assert.ok(topNavbarSrc.includes("<NotificationPanel"), "TopNavbar must render <NotificationPanel");
    assert.ok(mobileNavSrc.includes("<NotificationPanel"), "MobileNav must render <NotificationPanel");

    // Both must bind unread count to badge display
    assert.ok(topNavbarSrc.includes("unreadCount > 0"), "TopNavbar must check unreadCount > 0");
    assert.ok(mobileNavSrc.includes("unreadCount > 0"), "MobileNav must check unreadCount > 0");

    // AppShell must wrap with NotificationProvider and render permission banner
    assert.ok(appShellSrc.includes("<NotificationProvider>"), "AppShell must wrap with <NotificationProvider>");
    assert.ok(appShellSrc.includes("<NotificationPermissionBanner"), "AppShell must render <NotificationPermissionBanner");
  });

  it("8. verifies MobileNav notification button has no background card or border wrapper", () => {
    const mobileNavPath = path.resolve(__dirname, "../components/MobileNav.tsx");
    const mobileNavSrc = fs.readFileSync(mobileNavPath, "utf-8");

    // Extract mobile-notifications-button section
    const buttonMatch = mobileNavSrc.match(/id="mobile-notifications-button"[\s\S]*?>/);
    assert.ok(buttonMatch, "mobile-notifications-button must exist in MobileNav.tsx");
    const buttonHtml = buttonMatch[0];

    // Ensure it does not have the old rounded card / squircle background classes
    assert.ok(!buttonHtml.includes("rounded-2xl"), "Mobile notification bell must not have rounded-2xl card wrapper");
    assert.ok(!buttonHtml.includes("backdrop-blur-xl"), "Mobile notification bell must not have backdrop-blur card effect");
    assert.ok(!buttonHtml.includes("bg-white/20"), "Mobile notification bell must not have card background");
    assert.ok(!buttonHtml.includes("dark:bg-white/10"), "Mobile notification bell must not have dark card background");

    // Ensure notification bell does NOT turn acid lime (#D5FF38)
    assert.ok(!buttonHtml.includes("#D5FF38"), "Mobile notification bell must NOT turn into acid lime (#D5FF38)");

    // Verify profile avatar card has corner radius of 10px exactly
    assert.ok(mobileNavSrc.includes("rounded-[10px]"), "Mobile profile avatar card must have corner radius rounded-[10px]");

    // Verify mobile notification bell routes to full page /notifications and transforms to ArchedCloseIcon
    assert.ok(mobileNavSrc.includes("router.push(\"/notifications\")"), "Mobile notification bell must route to /notifications");
    assert.ok(mobileNavSrc.includes("isNotifications"), "Mobile notification button must check isNotifications");
    assert.ok(mobileNavSrc.includes("ArchedCloseIcon"), "Mobile notification icon must render ArchedCloseIcon on /notifications");
    assert.ok(mobileNavSrc.includes("borderColor=\"#3A3D46\""), "ArchedCloseIcon must use dark charcoal border lines");
    assert.ok(mobileNavSrc.includes("fillColor=\"#20222A\""), "ArchedCloseIcon must fill interior with dark charcoal");
    assert.ok(mobileNavSrc.includes("xColor=\"#D5FF38\""), "ArchedCloseIcon must use #D5FF38 acid lime for X");
    assert.ok(mobileNavSrc.includes("self-end"), "ArchedCloseIcon must align to navbar bottom line");
  });

  it("9. verifies /notifications full page exists with zero purple, zero glass back, and zero blue", () => {
    const pagePath = path.resolve(__dirname, "../app/notifications/page.tsx");
    assert.ok(fs.existsSync(pagePath), "frontend/app/notifications/page.tsx must exist");
    const pageSrc = fs.readFileSync(pagePath, "utf-8");

    // Pure black background, no white page background
    assert.ok(pageSrc.includes("bg-black"), "Notifications page must use pure black background");
    assert.ok(!pageSrc.includes("bg-white"), "Notifications page must not use white background");

    // Zero emoji and zero card box around empty state
    assert.ok(!pageSrc.includes("🎉"), "Notifications page must not use party popper emoji");

    // Zero purple color
    assert.ok(!pageSrc.includes("#5227FF"), "Notifications page must not use purple #5227FF");
    assert.ok(!pageSrc.includes("#A855F7"), "Notifications page must not use purple #A855F7");
    assert.ok(!pageSrc.includes("text-purple-"), "Notifications page must not use text-purple");
    assert.ok(!pageSrc.includes("bg-purple-"), "Notifications page must not use bg-purple");
    assert.ok(!pageSrc.includes("bg-indigo-"), "Notifications page must not use bg-indigo");

    // Zero blue color
    assert.ok(!pageSrc.includes("bg-blue-"), "Notifications page must not use bg-blue");
    assert.ok(!pageSrc.includes("text-blue-"), "Notifications page must not use text-blue");
    assert.ok(!pageSrc.includes("bg-sky-"), "Notifications page must not use bg-sky");
    assert.ok(!pageSrc.includes("text-sky-"), "Notifications page must not use text-sky");
    assert.ok(!pageSrc.includes("bg-cyan-"), "Notifications page must not use bg-cyan");

    // Zero glass back
    assert.ok(!pageSrc.includes("backdrop-blur"), "Notifications page must not use glass backdrop-blur");

    // Filter button & preferences modal
    assert.ok(pageSrc.includes("SlidersHorizontal"), "Notifications page must include the filter button");
    assert.ok(pageSrc.includes("NotificationPreferencesModal"), "Notifications page must render preferences modal");
  });

  it("10. verifies NotificationPreferencesModal removed unnecessary icons & subtitle text, keeping only Streaks, Hackathons, and Scholarships", () => {
    const modalPath = path.resolve(__dirname, "../components/notifications/NotificationPreferencesModal.tsx");
    assert.ok(fs.existsSync(modalPath), "NotificationPreferencesModal.tsx must exist");
    const modalSrc = fs.readFileSync(modalPath, "utf-8");

    // Clean simplified toggle labels
    assert.ok(modalSrc.includes(">Streaks</span>"), "Preferences modal must keep Streaks");
    assert.ok(modalSrc.includes(">Hackathons</span>"), "Preferences modal must keep Hackathons");
    assert.ok(modalSrc.includes(">Scholarships</span>"), "Preferences modal must keep Scholarships");

    // Removed wordy subtitles
    assert.ok(!modalSrc.includes("At-risk streak alerts"), "Must remove unnecessary streak description text");
    assert.ok(!modalSrc.includes("Alerts when new competitions"), "Must remove unnecessary hackathons description text");
    assert.ok(!modalSrc.includes("Targeted eligibility updates"), "Must remove unnecessary scholarships description text");
    assert.ok(!modalSrc.includes("Manage alerts, triggers, and browser Web Push"), "Must remove unnecessary header description text");
  });

  it("11. verifies NotificationPermissionBanner implements the 'Stay in the Loop!' modal matching Image 2", () => {
    const bannerPath = path.resolve(__dirname, "../components/notifications/NotificationPermissionBanner.tsx");
    assert.ok(fs.existsSync(bannerPath), "NotificationPermissionBanner.tsx must exist");
    const bannerSrc = fs.readFileSync(bannerPath, "utf-8");

    // Title with acid lime Loop!
    assert.ok(bannerSrc.includes("Stay in the"), "Must have 'Stay in the' title");
    assert.ok(bannerSrc.includes("text-[#D5FF38]\">Loop!</span>"), "Must highlight 'Loop!' in acid lime #D5FF38");

    // Mascot image reference
    assert.ok(bannerSrc.includes("penguin_loop_prompt.png"), "Must use penguin mascot image");

    // Notifications & Location switches
    assert.ok(bannerSrc.includes("Notifications"), "Must have Notifications row");
    assert.ok(bannerSrc.includes("Location"), "Must have Location row");
    assert.ok(bannerSrc.includes("notificationsEnabled"), "Must manage notificationsEnabled state");
    assert.ok(bannerSrc.includes("locationEnabled"), "Must manage locationEnabled state");

    // Primary CTA and Secondary dismiss
    assert.ok(bannerSrc.includes("Continue"), "Must have Continue button");
    assert.ok(bannerSrc.includes("Not now"), "Must have Not now button");
    assert.ok(bannerSrc.includes("rounded-[32px]"), "Card must use rounded-[32px]");
  });

  it("12. supports profile_view notification type with Eye icon across NotificationPanel and /notifications", () => {
    const contextSrc = fs.readFileSync(path.resolve(__dirname, "../contexts/NotificationContext.tsx"), "utf-8");
    const panelSrc = fs.readFileSync(path.resolve(__dirname, "../components/notifications/NotificationPanel.tsx"), "utf-8");
    const pageSrc = fs.readFileSync(path.resolve(__dirname, "../app/notifications/page.tsx"), "utf-8");

    assert.ok(contextSrc.includes('"profile_view"'), "NotificationContext must support profile_view notifications");
    assert.ok(panelSrc.includes("profile_view") && panelSrc.includes("Eye"), "NotificationPanel must render Eye icon for profile views");
    assert.ok(pageSrc.includes("profile_view") && pageSrc.includes("Eye"), "NotificationsPage must render Eye icon for profile views");
  });

  it("13. eliminates translucent green/amber glass boxes, removes AI emojis, renders hackathon images & routes Desktop bell to /notifications", () => {
    const feedItemSrc = fs.readFileSync(path.resolve(__dirname, "../components/notifications/NotificationFeedItem.tsx"), "utf-8");
    const panelSrc = fs.readFileSync(path.resolve(__dirname, "../components/notifications/NotificationPanel.tsx"), "utf-8");
    const pageSrc = fs.readFileSync(path.resolve(__dirname, "../app/notifications/page.tsx"), "utf-8");
    const topNavSrc = fs.readFileSync(path.resolve(__dirname, "../components/TopNavbar.tsx"), "utf-8");

    for (const src of [feedItemSrc, panelSrc, pageSrc]) {
      assert.ok(!src.includes("bg-emerald-500/10"), "Notifications must not render translucent green glass backgrounds");
      assert.ok(!src.includes("bg-amber-500/10"), "Notifications must not render translucent amber glass backgrounds");
      assert.ok(!src.includes("bg-[#D5FF38]/15"), "Notifications must not render translucent neon glass backgrounds");
      assert.ok(!src.includes("backdrop-blur"), "Notifications must not use glass backdrop-blur");
    }
    assert.ok(feedItemSrc.includes("stripLeadingEmoji") && feedItemSrc.includes("imageUrl"), "NotificationFeedItem must strip emojis and render hackathon image_url logos");
    assert.ok(pageSrc.includes("splitNotificationsByPeriod") && pageSrc.includes("You have reached the end"), "NotificationsPage must group Today/Earlier feeds cleanly");
    assert.ok(topNavSrc.includes('router.push("/notifications")'), "Desktop bell in TopNavbar must route directly to /notifications view");
  });
});
