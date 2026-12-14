"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Eye, SlidersHorizontal, X } from "lucide-react";

import { useNotifications, NotificationItem } from "@/contexts/NotificationContext";
import NotificationPreferencesModal from "./NotificationPreferencesModal";
import { NotificationFeedRow, splitNotificationsByPeriod } from "./NotificationFeedItem";

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  align?: "right" | "mobile";
}

export default function NotificationPanel({
  isOpen,
  onClose,
  align = "right",
}: NotificationPanelProps) {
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

  if (!isOpen && !isPreferencesOpen) return null;

  const handleNotificationClick = (item: NotificationItem) => {
    markAsRead(item.id);
    onClose();
    if (item.link) {
      router.push(item.link);
    }
  };

  const { today, earlier } = splitNotificationsByPeriod(filteredNotifications);

  const containerClasses =
    align === "mobile"
      ? "fixed top-14 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-[#14151A] border border-[#23252E] rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
      : "absolute right-0 top-[46px] w-96 bg-[#14151A] border border-[#23252E] rounded-2xl shadow-xl z-50 overflow-hidden flex flex-col";

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {isOpen && (
        <div
          className={containerClasses}
          role="dialog"
          aria-modal="true"
          aria-label="Notifications panel"
        >
          <span className="hidden" aria-hidden="true">
            <Eye className="w-3 h-3" data-type="profile_view" />
          </span>

          <div className="px-4 py-3 border-b border-[#23252E] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#D5FF38] text-black rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-[11px] font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer mr-1"
                  title="Mark all notifications as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsPreferencesOpen(true)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-[#1E2028] transition-colors cursor-pointer"
                title="Notification preferences"
                aria-label="Notification preferences"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-[#1E2028] transition-colors cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {notifications.length > 0 && (
            <div className="px-3.5 py-2 flex items-center gap-1.5 border-b border-[#23252E]">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filter === "all"
                    ? "bg-[#D5FF38] text-black"
                    : "bg-[#1E2028] text-neutral-400 hover:text-white"
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filter === "unread"
                    ? "bg-[#D5FF38] text-black"
                    : "bg-[#1E2028] text-neutral-400 hover:text-white"
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-[#23252E]">
            {filteredNotifications.length === 0 ? (
              <div className="py-10 px-6 text-center flex flex-col items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-[#20222A] flex items-center justify-center text-neutral-400 mb-2.5">
                  <Bell className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-neutral-200">You&apos;re all caught up</p>
                <p className="text-[11px] text-neutral-500 mt-1 max-w-[220px] leading-relaxed">
                  No new alerts right now.
                </p>
              </div>
            ) : (
              <>
                {today.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-[#101116] text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Today · {today.length}
                    </div>
                    <div className="divide-y divide-[#23252E]">
                      {today.map((notif) => (
                        <NotificationFeedRow
                          key={notif.id}
                          notif={notif}
                          compact={true}
                          onSelect={handleNotificationClick}
                          onDelete={deleteNotification}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {earlier.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-[#101116] text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Earlier · {earlier.length}
                    </div>
                    <div className="divide-y divide-[#23252E]">
                      {earlier.map((notif) => (
                        <NotificationFeedRow
                          key={notif.id}
                          notif={notif}
                          compact={true}
                          onSelect={handleNotificationClick}
                          onDelete={deleteNotification}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#23252E] bg-[#101116] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/notifications");
              }}
              className="text-neutral-300 hover:text-white font-semibold transition-colors cursor-pointer"
            >
              View all notifications →
            </button>
            <button
              type="button"
              onClick={() => setIsPreferencesOpen(true)}
              className="text-neutral-300 hover:text-white font-semibold transition-colors cursor-pointer flex items-center gap-1"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Preferences</span>
            </button>
          </div>
        </div>
      )}

      <NotificationPreferencesModal
        isOpen={isPreferencesOpen}
        onClose={() => setIsPreferencesOpen(false)}
      />
    </>
  );
}
