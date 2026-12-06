"use client";

import React from "react";
import { ListTodo, CalendarDays } from "lucide-react";

export type TasksPageSection = "todo" | "calendar";

interface TasksBottomNavProps {
  activeSection: TasksPageSection;
  onSelectSection: (section: TasksPageSection) => void;
  onNewTask: () => void;
}

export default function TasksBottomNav({
  activeSection,
  onSelectSection,
  onNewTask,
}: TasksBottomNavProps) {
  return (
    <nav
      aria-label="Tasks navigation"
      data-testid="tasks-bottom-nav"
      className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)] flex items-center gap-1 p-1 rounded-full bg-[#161719] border border-[#2E3036] ring-4 ring-black shadow-none"
    >
      {/* Navigation views: 1. To-Do  2. Calendar */}
      <button
        type="button"
        onClick={() => onSelectSection("todo")}
        data-testid="tasks-nav-todo"
        aria-pressed={activeSection === "todo"}
        className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
          activeSection === "todo"
            ? "bg-[#D5FF38] text-[#111315] font-bold"
            : "bg-transparent text-neutral-400 font-semibold hover:text-white hover:bg-[#222428]"
        }`}
      >
        <ListTodo className="w-4 h-4 shrink-0" />
        <span>To-Do</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectSection("calendar")}
        data-testid="tasks-nav-calendar"
        aria-pressed={activeSection === "calendar"}
        className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
          activeSection === "calendar"
            ? "bg-[#D5FF38] text-[#111315] font-bold"
            : "bg-transparent text-neutral-400 font-semibold hover:text-white hover:bg-[#222428]"
        }`}
      >
        <CalendarDays className="w-4 h-4 shrink-0" />
        <span>Calendar</span>
      </button>

      <span aria-hidden="true" className="w-px h-5 bg-[#2E3036] mx-0.5 shrink-0" />

      {/* 3. Action button: New Task */}
      <button
        type="button"
        onClick={onNewTask}
        data-testid="tasks-fab-add-btn"
        aria-label="New Task"
        className="px-4 sm:px-5 py-2 rounded-full bg-[#222428] hover:bg-[#2E3036] border border-[#2E3036] text-white text-xs sm:text-sm font-bold tracking-tight shadow-none whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <span>New Task</span>
      </button>
    </nav>
  );
}
