"use client";

import React from "react";
import {
  Check,
  Clock,
  AlertCircle,
  Timer,
  Edit3,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import { Task, TaskPriority } from "@/types/task";
import { formatDueDate, isOverdue } from "@/lib/tasks/dateUtils";

interface TaskCardProps {
  task: Task;
  onToggleStatus: (task: Task) => void;
  onOpenDetails: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

const PRIORITY_DOT: Record<TaskPriority, { dot: string; label: string; text: string }> = {
  high: { dot: "bg-rose-400", label: "High", text: "text-rose-400" },
  medium: { dot: "bg-amber-400", label: "Med", text: "text-amber-300" },
  low: { dot: "bg-neutral-500", label: "Low", text: "text-neutral-400" },
};

export default function TaskCard({
  task,
  onToggleStatus,
  onOpenDetails,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const isCompleted = task.status === "completed";
  const overdue = isOverdue(task.due_at, task.status);

  const subtasks = task.subtasks || [];
  const completedSubtasks = subtasks.filter((s) => s.is_completed).length;
  const totalSubtasks = subtasks.length;
  const subtaskPct =
    totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  const formatDuration = (minutes: number | null | undefined): string | null => {
    if (!minutes || minutes <= 0) return null;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
  };

  const displayTime =
    task.time_range || (task.due_at ? formatDueDate(task.due_at) : null);
  const durationLabel = formatDuration(task.estimated_minutes);
  const priorityStyle = PRIORITY_DOT[task.priority] || PRIORITY_DOT.low;

  return (
    <div
      data-testid="task-card"
      className={`group relative rounded-[22px] border p-3.5 sm:p-4 shadow-none transition-colors duration-150 ${
        isCompleted
          ? "bg-[#131416] border-[#222327] opacity-75"
          : overdue
            ? "bg-[#161719] border-rose-500/40 hover:border-rose-400/60"
            : "bg-[#161719] border-[#26272B] hover:border-neutral-600"
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Direct 1-tap completion toggle */}
        <button
          type="button"
          onClick={() => onToggleStatus(task)}
          data-testid="task-card-toggle-btn"
          aria-label={isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
          aria-pressed={isCompleted}
          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isCompleted
              ? "bg-[#D5FF38] border border-[#D5FF38] text-[#111315]"
              : "border-2 border-neutral-600 hover:border-[#D5FF38] bg-transparent text-transparent"
          }`}
        >
          {isCompleted && <Check className="w-3 h-3 stroke-[3]" />}
        </button>

        {/* Main task summary */}
        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onOpenDetails(task)}
            className="text-left w-full cursor-pointer"
            aria-label={`Open details for task: ${task.title}`}
          >
            <h3
              className={`text-[15px] sm:text-base font-bold leading-snug break-words transition-colors ${
                isCompleted
                  ? "line-through text-neutral-500"
                  : "text-white group-hover:text-[#D5FF38]"
              }`}
            >
              {task.title}
            </h3>
          </button>

          {task.description && (
            <p className="mt-0.5 text-xs sm:text-[13px] text-neutral-400 line-clamp-1 font-normal">
              {task.description}
            </p>
          )}

          {/* Single crisp metadata line (no duplicates, no fake placeholders) */}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs">
            {displayTime && (
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  overdue ? "text-rose-400" : "text-neutral-400"
                }`}
              >
                {overdue ? (
                  <AlertCircle className="w-3 h-3 shrink-0" />
                ) : (
                  <Clock className="w-3 h-3 text-neutral-500 shrink-0" />
                )}
                <span>{overdue ? `Overdue · ${displayTime}` : displayTime}</span>
              </span>
            )}

            <span className="text-neutral-400 font-medium">{task.category}</span>

            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${priorityStyle.text}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${priorityStyle.dot}`} />
              <span>{priorityStyle.label}</span>
            </span>

            {durationLabel && (
              <span className="inline-flex items-center gap-1 text-neutral-400 font-medium tabular-nums">
                <Timer className="w-3 h-3 text-neutral-500 shrink-0" />
                <span>{durationLabel}</span>
              </span>
            )}
          </div>

          {/* Slim subtask bar (only rendered when subtasks exist) */}
          {totalSubtasks > 0 && (
            <div
              onClick={() => onOpenDetails(task)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDetails(task);
                }
              }}
              aria-label={`Subtasks progress: ${completedSubtasks} of ${totalSubtasks} completed.`}
              className="mt-2.5 flex items-center gap-2 cursor-pointer"
            >
              <div className="flex-1 h-1 rounded-full bg-[#222428] overflow-hidden">
                <div
                  className="h-full bg-[#D5FF38] rounded-full transition-all duration-300"
                  style={{ width: `${subtaskPct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-neutral-400 tabular-nums shrink-0">
                {completedSubtasks}/{totalSubtasks}
              </span>
            </div>
          )}
        </div>

        {/* Clean right actions */}
        <div className="flex items-center gap-1 shrink-0 self-center">
          <div className="hidden sm:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="p-1.5 rounded-full text-neutral-400 hover:text-[#D5FF38] hover:bg-[#222428] transition-colors cursor-pointer"
              aria-label={`Edit ${task.title}`}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(task)}
              className="p-1.5 rounded-full text-neutral-400 hover:text-rose-400 hover:bg-[#222428] transition-colors cursor-pointer"
              aria-label={`Delete ${task.title}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(task)}
            data-testid="task-card-open-btn"
            aria-label={`Open details for ${task.title}`}
            className="w-8 h-8 rounded-full bg-[#222428] text-neutral-300 hover:bg-[#D5FF38] hover:text-[#111315] flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-none"
          >
            <ArrowUpRight className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>
    </div>
  );
}
