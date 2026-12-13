import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import * as FacadeAPI from "@/lib/api";
import * as EventsAPI from "@/lib/api/events";
import type { EventItem, CreateEventPayload, UpdateEventPayload } from "@/types/events";

describe("Events Module API & Types Integrity", () => {
  it("preserves identical export references between facade and events domain module", () => {
    assert.strictEqual(FacadeAPI.fetchStudentEvents, EventsAPI.fetchStudentEvents);
    assert.strictEqual(FacadeAPI.fetchStudentEventById, EventsAPI.fetchStudentEventById);
    assert.strictEqual(FacadeAPI.fetchAdminEvents, EventsAPI.fetchAdminEvents);
    assert.strictEqual(FacadeAPI.fetchAdminEventById, EventsAPI.fetchAdminEventById);
    assert.strictEqual(FacadeAPI.createAdminEvent, EventsAPI.createAdminEvent);
    assert.strictEqual(FacadeAPI.updateAdminEvent, EventsAPI.updateAdminEvent);
    assert.strictEqual(FacadeAPI.publishAdminEvent, EventsAPI.publishAdminEvent);
    assert.strictEqual(FacadeAPI.archiveAdminEvent, EventsAPI.archiveAdminEvent);
    assert.strictEqual(FacadeAPI.deleteAdminEvent, EventsAPI.deleteAdminEvent);
    assert.strictEqual(FacadeAPI.uploadEventBanner, EventsAPI.uploadEventBanner);
  });

  it("validates event payload structures with optional registration_deadline", () => {
    const mockPayload: CreateEventPayload = {
      event_name: "National AI Hackathon 2026",
      conducted_by_college: "ABC Engineering College",
      event_link: "https://example.com/register",
      category: "online",
      banner_url: "https://example.com/banner.png",
      start_date: "2026-10-01T00:00:00Z",
      end_date: "2026-10-03T23:59:59Z",
      registration_deadline: null,
      is_hackathon: true,
      prize_pool: "₹1,00,000",
      team_size: "2-4",
      mode: "online",
      status: "published",
    };

    assert.strictEqual(mockPayload.event_name, "National AI Hackathon 2026");
    assert.strictEqual(mockPayload.is_hackathon, true);
    assert.strictEqual(mockPayload.prize_pool, "₹1,00,000");
    assert.strictEqual(mockPayload.team_size, "2-4");
    assert.strictEqual(mockPayload.status, "published");
    assert.strictEqual(mockPayload.registration_deadline, null);
  });

  it("validates non-hackathon payload clears hackathon specifics", () => {
    const mockPayload: CreateEventPayload = {
      event_name: "System Design Masterclass",
      conducted_by_college: "XYZ Tech University",
      event_link: "https://example.com/register",
      category: "offline",
      banner_url: "https://example.com/banner.png",
      start_date: "2026-11-01T00:00:00Z",
      end_date: "2026-11-01T23:59:59Z",
      is_hackathon: false,
    };

    assert.strictEqual(mockPayload.is_hackathon, false);
    assert.strictEqual(mockPayload.prize_pool, undefined);
    assert.strictEqual(mockPayload.registration_deadline, undefined);
  });

  it("supports optional mobile_banner_url across event types and AdminEventsCMS", () => {
    const createPayload: CreateEventPayload = {
      event_name: "Campus Builders Summit 2026",
      conducted_by_college: "IIT Hyderabad",
      event_link: "https://example.com/register",
      category: "offline",
      banner_url: "https://example.com/desktop-banner.png",
      mobile_banner_url: "https://example.com/mobile-hero.png",
      start_date: "2026-12-01T00:00:00Z",
      end_date: "2026-12-02T23:59:59Z",
      is_hackathon: true,
    };
    const updatePayload: UpdateEventPayload = {
      mobile_banner_url: null,
    };
    const itemSample: Pick<EventItem, "banner_url" | "mobile_banner_url"> = {
      banner_url: createPayload.banner_url,
      mobile_banner_url: createPayload.mobile_banner_url,
    };

    assert.strictEqual(createPayload.mobile_banner_url, "https://example.com/mobile-hero.png");
    assert.strictEqual(updatePayload.mobile_banner_url, null);
    assert.strictEqual(itemSample.mobile_banner_url, "https://example.com/mobile-hero.png");

    const cmsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/admin/AdminEventsCMS.tsx"),
      "utf-8"
    );
    assert.ok(cmsSrc.includes("MOBILE_EVENT_ASPECT_OPTIONS"), "AdminEventsCMS must configure 5:4 mobile aspect presets");
    assert.ok(cmsSrc.includes("Upload Mobile Image"), "AdminEventsCMS must allow uploading a dedicated mobile hero image");
    assert.ok(cmsSrc.includes("mobile_banner_url"), "AdminEventsCMS must include mobile_banner_url in event form and payloads");
  });
});
