"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Task } from "@/types/task";

interface TaskCalendarViewProps {
  tasks: Task[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MON_TO_SUN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function toLocalDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getDateKeyFromIso(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

export default function TaskCalendarView({ tasks }: TaskCalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = toLocalDateKey(today);

  const [viewMonth, setViewMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  // Compute calendar task indicators and actual completed to-do counts dynamically
  const {
    tasksByDate,
    completedCountByDate,
    monthCompletedCount,
    monthTotalCount,
  } = useMemo(() => {
    const taskMap = new Map<string, Task[]>();
    const doneMap = new Map<string, number>();
    let completedInMonth = 0;
    let totalInMonth = 0;

    const targetYear = viewMonth.getFullYear();
    const targetMonth = viewMonth.getMonth();

    for (const task of tasks) {
      const dueKey = getDateKeyFromIso(task.due_at);
      if (dueKey) {
        const list = taskMap.get(dueKey);
        if (list) list.push(task);
        else taskMap.set(dueKey, [task]);
      }

      const monthRefIso = task.due_at || task.completed_at || task.created_at;
      const monthDt = monthRefIso ? new Date(monthRefIso) : null;
      const inTargetMonth =
        monthDt &&
        !isNaN(monthDt.getTime()) &&
        monthDt.getFullYear() === targetYear &&
        monthDt.getMonth() === targetMonth;

      if (inTargetMonth) {
        totalInMonth += 1;
        if (task.status === "completed") {
          completedInMonth += 1;
        }
      }

      if (task.status === "completed") {
        const completedKey =
          getDateKeyFromIso(task.completed_at) ||
          dueKey ||
          getDateKeyFromIso(task.updated_at);
        if (completedKey) {
          doneMap.set(completedKey, (doneMap.get(completedKey) || 0) + 1);
        }
      }
    }

    return {
      tasksByDate: taskMap,
      completedCountByDate: doneMap,
      monthCompletedCount: completedInMonth,
      monthTotalCount: totalInMonth,
    };
  }, [tasks, viewMonth]);

  const monthCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        key: toLocalDateKey(new Date(year, month, day)),
        day,
      });
    }
    return cells;
  }, [viewMonth]);

  // Weekly bars (Mon..Sun) around selectedKey showing completed to-do counts per day
  const { weekBars, scaleMaxCount, yTicks } = useMemo(() => {
    const selectedDate = parseDateKey(selectedKey);
    const jsDay = selectedDate.getDay();
    const offsetFromMonday = (jsDay + 6) % 7;
    const monday = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate() - offsetFromMonday
    );

    const bars = SHORT_MON_TO_SUN.map((label, idx) => {
      const d = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + idx
      );
      const key = toLocalDateKey(d);
      const count = completedCountByDate.get(key) || 0;
      return {
        label,
        key,
        count,
      };
    });

    const peak = Math.max(0, ...bars.map((b) => b.count));
    const maxScale = peak <= 4 ? 4 : Math.ceil(peak / 4) * 4;
    const step = maxScale / 4;
    const ticks = [maxScale, maxScale - step, maxScale - step * 2, maxScale - step * 3, 0];

    return {
      weekBars: bars,
      scaleMaxCount: maxScale,
      yTicks: ticks,
    };
  }, [selectedKey, completedCountByDate]);

  const monthHeading = viewMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const handlePrevMonth = () => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const handleNextMonth = () => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  const handleJumpToday = () => {
    setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedKey(todayKey);
  };

  return (
    <div data-testid="task-calendar-view" className="space-y-4">
      {/* Month calendar panel */}
      <div className="rounded-[24px] bg-[#161719] border border-[#26272B] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#D5FF38]" />
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {monthHeading}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToday}
              className="px-2.5 py-1 rounded-lg bg-[#222428] border border-[#2E3036] text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg bg-[#222428] border border-[#2E3036] flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg bg-[#222428] border border-[#2E3036] flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-[11px] font-semibold text-neutral-500"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {monthCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-10 sm:h-11" />;
            }

            const dayTasks = tasksByDate.get(cell.key) || [];
            const hasIncomplete = dayTasks.some((t) => t.status !== "completed");
            const isSelected = selectedKey === cell.key;
            const isToday = todayKey === cell.key;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedKey(cell.key)}
                aria-label={`${cell.key}, ${dayTasks.length} scheduled task${dayTasks.length === 1 ? "" : "s"}`}
                aria-pressed={isSelected}
                className={`h-10 sm:h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs sm:text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#D5FF38] text-[#111315] font-bold"
                    : isToday
                      ? "bg-[#222428] border border-[#D5FF38]/50 text-white font-semibold"
                      : "bg-transparent text-neutral-300 hover:bg-[#222428] font-medium"
                }`}
              >
                <span className="tabular-nums leading-none">{cell.day}</span>
                {dayTasks.length > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected
                        ? "bg-[#111315]"
                        : hasIncomplete
                          ? "bg-[#D5FF38]"
                          : "bg-emerald-400"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dark Charcoal Monthly Completed To-Dos Bar Chart Card */}
      <div
        data-testid="monthly-completed-todos-card"
        className="rounded-[24px] bg-[#161719] text-white border border-[#26272B] p-4 sm:p-5 shadow-none"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm sm:text-base font-medium text-neutral-400">
            Monthly <span className="font-bold text-white">Completed To-Dos</span>
          </h3>
          <div
            data-testid="monthly-completed-todos-total"
            className="text-2xl sm:text-3xl font-black tracking-tight text-white tabular-nums"
          >
            {monthCompletedCount}
            <span className="text-sm sm:text-base font-semibold text-neutral-500">
              /{monthTotalCount}
            </span>
          </div>
        </div>

        {/* Chart Area */}
        <div className="mt-4 relative flex gap-2.5 sm:gap-3 pt-7">
          {/* Y-Axis Integer Counts */}
          <div className="flex flex-col justify-between h-36 sm:h-40 text-[11px] font-medium text-neutral-500 pr-1 select-none shrink-0 tabular-nums text-right min-w-[20px]">
            {yTicks.map((tick, idx) => (
              <span key={idx} className="leading-none">
                {tick}
              </span>
            ))}
          </div>

          {/* Dashed Horizontal Gridlines + Interactive Bars */}
          <div className="relative flex-1">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-36 sm:h-40 flex flex-col justify-between pointer-events-none"
            >
              {yTicks.map((_, idx) => (
                <div
                  key={idx}
                  className="w-full border-t border-dashed border-[#26272B]"
                />
              ))}
            </div>

            <div className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-36 sm:h-40 overflow-visible">
              {weekBars.map((bar) => {
                const isActive = bar.key === selectedKey;
                const heightPct =
                  bar.count <= 0
                    ? 0
                    : Math.min(100, Math.round((bar.count / scaleMaxCount) * 100));

                return (
                  <button
                    key={bar.key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(bar.key);
                      const dt = parseDateKey(bar.key);
                      if (
                        dt.getFullYear() !== viewMonth.getFullYear() ||
                        dt.getMonth() !== viewMonth.getMonth()
                      ) {
                        setViewMonth(new Date(dt.getFullYear(), dt.getMonth(), 1));
                      }
                    }}
                    data-testid={`completed-todos-bar-${bar.label.toLowerCase()}`}
                    aria-label={`${bar.label} (${bar.key}): ${bar.count} completed`}
                    aria-pressed={isActive}
                    className="group relative h-full flex flex-col justify-end items-center overflow-visible cursor-pointer focus-visible:outline-none"
                  >
                    {/* Callout pill directly above active bar */}
                    {isActive && (
                      <span
                        data-testid="completed-todos-active-pill"
                        className="mb-1.5 shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md bg-[#D5FF38] text-[#111315] text-[10px] sm:text-[11px] font-bold shadow-none pointer-events-none"
                      >
                        {bar.count} done
                      </span>
                    )}

                    {/* Proportional Bar (flat 3px track at 0 so zero isn't faked as tall) */}
                    <span
                      style={
                        bar.count > 0
                          ? { height: `${heightPct}%` }
                          : { height: "3px" }
                      }
                      className={`w-full max-w-[38px] shrink-0 transition-all duration-200 ${
                        bar.count > 0 ? "rounded-t-xl" : "rounded-full"
                      } ${
                        isActive
                          ? "bg-[#2F6BFF]"
                          : bar.count > 0
                            ? "bg-[#2E3138] group-hover:bg-[#3A3E47]"
                            : "bg-[#24262B] group-hover:bg-[#2E3036]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* X-Axis Labels */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 mt-2 text-center">
              {weekBars.map((bar) => {
                const isActive = bar.key === selectedKey;
                return (
                  <span
                    key={`${bar.key}-label`}
                    className={`text-[11px] font-semibold ${
                      isActive ? "text-white" : "text-neutral-500"
                    }`}
                  >
                    {bar.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
