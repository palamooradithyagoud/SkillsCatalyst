"use client";

import React from "react";
import {
  ListTodo,
  Calendar,
  Clock,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { TaskView, TASK_VIEW_LABELS } from "@/types/task";

interface TaskViewTabsProps {
  activeView: TaskView;
  onSelectView: (view: TaskView) => void;
  counts: Record<TaskView, number>;
}

interface TabDef {
  id: TaskView;
  label: string;
  icon: React.ElementType;
}

const TABS: TabDef[] = [
  { id: "all", label: TASK_VIEW_LABELS.all, icon: ListTodo },
  { id: "today", label: TASK_VIEW_LABELS.today, icon: Calendar },
  { id: "completed", label: TASK_VIEW_LABELS.completed, icon: CheckCircle2 },
  { id: "upcoming", label: TASK_VIEW_LABELS.upcoming, icon: Clock },
  { id: "past_due", label: TASK_VIEW_LABELS.past_due, icon: AlertCircle },
  { id: "in_progress", label: TASK_VIEW_LABELS.in_progress, icon: PlayCircle },
];

export default function TaskViewTabs({
  activeView,
  onSelectView,
  counts,
}: TaskViewTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Task views"
      data-testid="task-view-tabs"
      className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#161719] border border-[#26272B] shadow-none overflow-x-auto no-scrollbar overscroll-contain"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeView === tab.id;
        const count = counts[tab.id] || 0;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelectView(tab.id)}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm transition-colors shrink-0 cursor-pointer shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]/70 ${
              isActive
                ? "bg-[#D5FF38] text-[#111315] font-bold"
                : "bg-transparent text-neutral-400 font-semibold hover:text-white hover:bg-[#222428]"
            }`}
          >
            <Icon
              className={`w-4 h-4 ${
                isActive ? "text-[#111315]" : "text-neutral-500"
              }`}
            />
            <span>{tab.label}</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                isActive
                  ? "bg-[#161719] text-[#D5FF38]"
                  : "bg-[#222428] text-neutral-300"
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
