"use client";

import React from "react";
import { Task, CreateTaskPayload, UpdateTaskPayload } from "@/types/task";
import TaskFormView from "@/components/tasks/TaskFormView";

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload | UpdateTaskPayload) => Promise<void>;
  initialTask?: Task | null;
  defaultDueAt?: string;
}

export default function TaskModal({
  isOpen,
  onClose,
  onSubmit,
  initialTask,
  defaultDueAt = "",
}: TaskModalProps) {
  if (!isOpen) return null;

  const modalKey = `${initialTask?.id || "new"}-${defaultDueAt || "none"}`;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 pt-16 sm:p-5 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      data-testid="task-modal"
    >
      <div className="w-full max-w-xl max-h-full flex">
        <TaskFormView
          key={modalKey}
          variant="modal"
          initialTask={initialTask}
          defaultDueAt={defaultDueAt}
          onCancel={onClose}
          onSubmit={async (payload) => {
            await onSubmit(payload);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
