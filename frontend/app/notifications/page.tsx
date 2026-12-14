"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCheck,
  Eye,
  SlidersHorizontal,
} from "lucide-react";

import { useNotifications, NotificationItem } from "@/contexts/NotificationContext";
import { fetchStudentEvents } from "@/lib/api/events";
import NotificationPreferencesModal from "@/components/notifications/NotificationPreferencesModal";
import {
  NotificationFeedRow,
  splitNotificationsByPeriod,
} from "@/components/notifications/NotificationFeedItem";

function formatEventDateParts(isoDate?: string | null): { month: string; day: string } {
  if (!isoDate) return { month: "SOON", day: "—" };
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return { month: "SOON", day: "—" };
  return {
    month: parsed.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    day: String(parsed.getDate()),
  };
}

export default function NotificationsPage() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    filter,
    setFilter,
    filteredNotifications,
    markAllAsRead,
    markAsRead,
    deleteNotification,
  } = useNotifications();

  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);

  const { data: eventsData } = useQuery({
    queryKey: ["notifications-upcoming-events"],
    queryFn: () => fetchStudentEvents(),
    staleTime: 120_000,
    retry: 1,
  });

  const upcomingEvents = useMemo(
    () => (eventsData?.events || []).slice(0, 3),
    [eventsData?.events]
  );

  const { today, earlier } = useMemo(
    () => splitNotificationsByPeriod(filteredNotifications),
    [filteredNotifications]
  );

  const handleNotificationClick = async (item: NotificationItem) => {
    await markAsRead(item.id);
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white pb-28 md:pb-16 pt-2 sm:pt-4 max-w-5xl mx-auto px-3 sm:px-6">
      <span className="hidden" aria-hidden="true">
        <Eye className="w-3 h-3" data-type="profile_view" />
      </span>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Notifications Feed Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#18191E] border border-[#23252E] flex items-center justify-center text-neutral-200 shrink-0">
                <Bell className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
                  Notifications
                </h1>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {unreadCount > 0 ? `${unreadCount} unread updates` : "You're all caught up"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#18191E] border border-[#23252E] text-xs font-semibold text-neutral-200 hover:text-white transition-colors cursor-pointer"
                  title="Mark all notifications as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsPreferencesOpen(true)}
                aria-label="Notification Preferences"
                title="Notification Preferences"
                className="w-9 h-9 rounded-full bg-[#18191E] border border-[#23252E] flex items-center justify-center text-neutral-300 hover:text-white hover:bg-[#20222A] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 border-b border-[#1D1F27] pb-4">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                filter === "all"
                  ? "bg-[#D5FF38] text-black"
                  : "bg-[#18191E] text-neutral-400 hover:text-white"
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                filter === "unread"
                  ? "bg-[#D5FF38] text-black"
                  : "bg-[#18191E] text-neutral-400 hover:text-white"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Grouped Feeds */}
          {filteredNotifications.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center justify-center">
              <Bell className="w-7 h-7 text-neutral-600 mb-3 stroke-[1.6]" />
              <h3 className="text-sm font-bold text-neutral-200">You&apos;re all caught up</h3>
              <p className="text-xs text-neutral-500 mt-1 max-w-xs leading-relaxed">
                {filter === "unread"
                  ? "You have zero unread notifications."
                  : "No notifications right now. Check back after hackathons, profile views, or daily practice."}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {today.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      Today
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#18191E] text-[10px] font-bold text-neutral-300 tabular-nums">
                      {today.length}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#14151A] border border-[#23252E] divide-y divide-[#23252E] overflow-hidden">
                    {today.map((notif) => (
                      <NotificationFeedRow
                        key={notif.id}
                        notif={notif}
                        onSelect={handleNotificationClick}
                        onDelete={deleteNotification}
                      />
                    ))}
                  </div>
                </div>
              )}

              {earlier.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      Earlier
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#18191E] text-[10px] font-bold text-neutral-300 tabular-nums">
                      {earlier.length}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#14151A] border border-[#23252E] divide-y divide-[#23252E] overflow-hidden">
                    {earlier.map((notif) => (
                      <NotificationFeedRow
                        key={notif.id}
                        notif={notif}
                        onSelect={handleNotificationClick}
                        onDelete={deleteNotification}
                      />
                    ))}
                  </div>
                </div>
              )}

              <p className="text-center text-xs text-neutral-500 pt-1">
                You have reached the end
              </p>
            </div>
          )}
        </div>

        {/* Right Sidebar: Live Events (Matte SkillsCatalyst style, Zero glass/glow/mascot) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-[#14151A] border border-[#23252E] p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#D5FF38]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-white tracking-tight">
                Don&apos;t Miss These Events
              </h2>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingEvents.map((ev) => {
                  const dateParts = formatEventDateParts(ev.start_date);
                  const thumb = (ev.banner_url || ev.mobile_banner_url || "").trim();
                  return (
                    <Link
                      key={ev.id}
                      href={`/explore?tab=events&eventId=${ev.id}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-[#1A1C23] hover:bg-[#20232C] transition-colors"
                    >
                      {thumb ? (
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#242731] shrink-0">
                          <img
                            src={thumb}
                            alt={ev.event_name}
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#20222A] flex flex-col items-center justify-center shrink-0 leading-none">
                          <span className="text-[9px] font-bold text-neutral-400">
                            {dateParts.month}
                          </span>
                          <span className="text-xs font-extrabold text-white mt-0.5">
                            {dateParts.day}
                          </span>
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {ev.event_name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-bold text-[#D5FF38]">
                            {dateParts.month} {dateParts.day} · Live
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 leading-relaxed">
                Explore upcoming hackathons, workshops, and live coding challenges.
              </p>
            )}

            <Link
              href="/explore?tab=events"
              className="w-full py-2 px-3 rounded-xl bg-[#1E2028] hover:bg-[#272A35] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>View All Events</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>

      <NotificationPreferencesModal
        isOpen={isPreferencesOpen}
        onClose={() => setIsPreferencesOpen(false)}
      />
    </div>
  );
}
