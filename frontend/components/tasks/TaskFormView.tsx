"use client";

import React, { useState, useEffect, useRef } from "react";
import { Loader2, Clock, X } from "lucide-react";
import {
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  CreateTaskPayload,
  UpdateTaskPayload,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/types/task";
import { validateTaskForm } from "@/lib/tasks/validation";
import { toDateTimeLocalString } from "@/lib/tasks/dateUtils";

export interface TaskFormViewProps {
  onCancel: () => void;
  onSubmit: (payload: CreateTaskPayload | UpdateTaskPayload) => Promise<void>;
  initialTask?: Task | null;
  defaultDueAt?: string;
  variant?: "page" | "modal";
}

const TIME_RANGE_PRESETS = [
  "10:00-11:30 PM",
  "12:00-01:00 PM",
  "02:00-03:30 PM",
  "04:00-05:00 PM",
  "06:30-08:00 PM",
];

/**
 * Shared create/edit task form used both on the full-page `/tasks/new` route
 * and inside `TaskModal` (preserving consistent validation and dark-charcoal UI).
 */
export default function TaskFormView({
  onCancel,
  onSubmit,
  initialTask,
  defaultDueAt = "",
  variant = "page",
}: TaskFormViewProps) {
  const isEditing = Boolean(initialTask);

  const [title, setTitle] = useState(initialTask?.title || "");
  const [description, setDescription] = useState(initialTask?.description || "");
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status || "todo");
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority || "medium");
  const [category, setCategory] = useState<TaskCategory>(initialTask?.category || "Study");
  const [dueAt, setDueAt] = useState(
    initialTask ? toDateTimeLocalString(initialTask.due_at) : defaultDueAt
  );
  const [timeRange, setTimeRange] = useState(initialTask?.time_range || "");
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>(
    initialTask?.estimated_minutes !== null &&
      initialTask?.estimated_minutes !== undefined
      ? String(initialTask.estimated_minutes)
      : ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusTimer = setTimeout(() => {
      titleInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting && variant === "modal") {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitting, onCancel, variant]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const payload: CreateTaskPayload & UpdateTaskPayload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      category,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      time_range: timeRange.trim() || null,
      collaborators: initialTask?.collaborators || [],
      estimated_minutes: estimatedMinutes.trim() ? parseInt(estimatedMinutes, 10) : null,
    };

    const validation = validateTaskForm(payload);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      setIsSubmitting(true);
      setErrors({});
      await onSubmit(payload);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save task. Please try again.";
      setErrors({ form: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const fields = (
    <>
      {errors.form && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs font-semibold"
        >
          {errors.form}
        </div>
      )}

      {/* Task Title */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label
            htmlFor="task-title-input"
            className="text-xs font-bold text-neutral-200"
          >
            Task Title <span className="text-rose-500">*</span>
          </label>
          <span className="text-[10px] text-neutral-500 tabular-nums">
            {title.length}/255
          </span>
        </div>
        <input
          ref={titleInputRef}
          id="task-title-input"
          type="text"
          required
          maxLength={255}
          placeholder="Enter task title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: "" }));
          }}
          className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-[#111214] border ${
            errors.title
              ? "border-rose-500 focus:border-rose-400"
              : "border-[#26272B] focus:border-[#D5FF38]"
          } text-white placeholder-neutral-500 focus:outline-none transition-colors`}
        />
        {errors.title && (
          <p className="mt-1 text-xs text-rose-400 font-medium">{errors.title}</p>
        )}
      </div>

      {/* Subtitle / Description */}
      <div>
        <label
          htmlFor="task-desc-input"
          className="block text-xs font-bold text-neutral-200 mb-1"
        >
          Subtitle / Description <span className="text-neutral-500 font-normal">(optional)</span>
        </label>
        <input
          id="task-desc-input"
          type="text"
          maxLength={4000}
          placeholder="Short notes or topic details"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-[#111214] border border-[#26272B] text-white placeholder-neutral-500 focus:outline-none focus:border-[#D5FF38] transition-colors"
        />
      </div>

      {/* Time Range / Schedule */}
      <div className="p-3.5 rounded-2xl bg-[#111214] border border-[#26272B] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="task-time-range-input"
            className="text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-[#D5FF38]" />
            <span>Time Range / Schedule</span>
          </label>
          <span className="text-[10px] text-neutral-400">
            Optional display slot
          </span>
        </div>

        <input
          id="task-time-range-input"
          type="text"
          placeholder="e.g. 10:00-11:30 PM"
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value)}
          className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#161719] border border-[#26272B] text-white placeholder-neutral-500 focus:outline-none focus:border-[#D5FF38] transition-colors"
        />

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-semibold text-neutral-400 mr-1">
            Presets:
          </span>
          {TIME_RANGE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTimeRange(preset)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                timeRange === preset
                  ? "bg-[#D5FF38] text-[#111315] font-bold"
                  : "bg-[#161719] text-neutral-300 border border-[#26272B] hover:border-neutral-500"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Category & Priority */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="task-category-select"
            className="block text-xs font-bold text-neutral-200 mb-1"
          >
            Category
          </label>
          <select
            id="task-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as TaskCategory)}
            className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#111214] border border-[#26272B] text-white [color-scheme:dark] focus:outline-none focus:border-[#D5FF38] cursor-pointer"
          >
            {TASK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="task-priority-select"
            className="block text-xs font-bold text-neutral-200 mb-1"
          >
            Priority
          </label>
          <select
            id="task-priority-select"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#111214] border border-[#26272B] text-white [color-scheme:dark] focus:outline-none focus:border-[#D5FF38] cursor-pointer"
          >
            {TASK_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {TASK_PRIORITY_LABELS[pr]} Priority
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Calendar Deadline & Duration */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="task-due-input"
            className="block text-xs font-bold text-neutral-200 mb-1"
          >
            Calendar Deadline <span className="text-neutral-500 font-normal">(optional)</span>
          </label>
          <input
            id="task-due-input"
            type="datetime-local"
            value={dueAt}
            onChange={(e) => {
              setDueAt(e.target.value);
              if (errors.due_at) setErrors((prev) => ({ ...prev, due_at: "" }));
            }}
            className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#111214] border border-[#26272B] text-white [color-scheme:dark] focus:outline-none focus:border-[#D5FF38] cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label
              htmlFor="task-duration-input"
              className="block text-xs font-bold text-neutral-200 mb-1"
            >
              Est. Duration
            </label>
            <input
              id="task-duration-input"
              type="number"
              min="0"
              max="10080"
              step="5"
              placeholder="Minutes"
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#111214] border border-[#26272B] text-white placeholder-neutral-500 focus:outline-none focus:border-[#D5FF38]"
            />
          </div>

          {isEditing && (
            <div className="flex-1">
              <label
                htmlFor="task-status-select"
                className="block text-xs font-bold text-neutral-200 mb-1"
              >
                Status
              </label>
              <select
                id="task-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-2.5 py-2.5 rounded-xl text-xs bg-[#111214] border border-[#26272B] text-white [color-scheme:dark] focus:outline-none focus:border-[#D5FF38] cursor-pointer"
              >
                {TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </>
  );

  if (variant === "modal") {
    return (
      <div className="relative w-full max-w-xl bg-[#161719] rounded-[24px] border border-[#26272B] shadow-none overflow-hidden max-h-full flex flex-col">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#26272B] shrink-0 bg-[#161719]">
          <div>
            <h2 id="task-modal-title" className="text-base sm:text-lg font-black text-white">
              {isEditing ? "Edit Task" : "Create New Task"}
            </h2>
            <p className="text-[11px] sm:text-xs text-neutral-400 mt-0.5">
              {isEditing
                ? "Update task details, category, priority, and schedule"
                : "Add a task with category, priority, and schedule"}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-[#222428] transition-colors cursor-pointer"
            aria-label="Close task modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain [scrollbar-width:thin] [scrollbar-color:#2E3036_transparent]">
            {fields}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-[#26272B] shrink-0 bg-[#161719]">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-neutral-400 hover:text-white hover:bg-[#222428] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#111315] bg-[#D5FF38] hover:bg-[#c8f526] shadow-none transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditing ? "Save Changes" : "Create Task"}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="task-form-page"
      className="rounded-[24px] bg-[#161719] border border-[#26272B] p-4 sm:p-6 space-y-4"
    >
      {fields}

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#26272B]">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-neutral-300 bg-[#222428] hover:text-white hover:bg-[#2A2D33] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          data-testid="task-form-submit-btn"
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#111315] bg-[#D5FF38] hover:bg-[#c8f526] shadow-none transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isEditing ? "Save Changes" : "Create Task"}</span>
        </button>
      </div>
    </form>
  );
}
