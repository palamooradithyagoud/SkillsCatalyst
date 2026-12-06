"use client";

import React, { Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { fetchTasks, createTask, updateTask } from "@/lib/api/tasks";
import { CreateTaskPayload, UpdateTaskPayload } from "@/types/task";
import TaskFormView from "@/components/tasks/TaskFormView";

function NewTaskPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user_id;
  const queryClient = useQueryClient();

  const { data: allTasks = [], isLoading } = useQuery({
    queryKey: ["tasks", userId],
    queryFn: () => fetchTasks(),
    enabled: Boolean(userId && editId),
  });

  const editingTask = useMemo(() => {
    if (!editId) return null;
    return allTasks.find((t) => t.id === editId) || null;
  }, [allTasks, editId]);

  const createMutation = useMutation({
    mutationFn: (payload: CreateTaskPayload) => createTask(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTaskPayload }) =>
      updateTask(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
    },
  });

  const handleBackToTasks = () => {
    router.push("/tasks");
  };

  const isWaitingForEditRecord = Boolean(editId && (isLoading || isAuthLoading) && !editingTask);

  return (
    <div
      data-testid="new-task-page"
      className="min-h-screen bg-black text-neutral-100 font-sans pb-14"
    >
      <div className="w-full max-w-[760px] mx-auto px-0.5 sm:px-4 md:px-6 pt-1 sm:pt-0 space-y-4">
        <div className="hidden md:flex items-center">
          <button
            type="button"
            onClick={handleBackToTasks}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#161719] hover:bg-[#1E2025] border border-[#26272B] hover:border-[#3E414A] text-xs font-semibold text-neutral-300 hover:text-white transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to tasks</span>
          </button>
        </div>

        <header className="space-y-1">
          <h1 className="text-[26px] sm:text-3xl font-black leading-tight text-white tracking-tight">
            {editId ? "Edit Task" : "Create New Task"}
          </h1>
          <p className="text-[13px] sm:text-sm text-neutral-400 font-medium leading-relaxed">
            {editId
              ? "Update task details, category, priority, and schedule."
              : "Add a task with category, priority, and schedule."}
          </p>
        </header>

        {isWaitingForEditRecord ? (
          <div className="py-16 rounded-[24px] bg-[#161719] border border-[#26272B] text-center space-y-3">
            <Loader2 className="w-6 h-6 text-neutral-200 animate-spin mx-auto" />
            <p className="text-xs sm:text-sm font-medium text-neutral-400">
              Loading task details...
            </p>
          </div>
        ) : (
          <TaskFormView
            key={editingTask?.id || "new"}
            variant="page"
            initialTask={editingTask}
            onCancel={handleBackToTasks}
            onSubmit={async (payload) => {
              if (editingTask) {
                await updateMutation.mutateAsync({
                  id: editingTask.id,
                  payload,
                });
              } else {
                await createMutation.mutateAsync(payload as CreateTaskPayload);
              }
              router.push("/tasks");
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function NewTaskPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-neutral-200 animate-spin" />
        </div>
      }
    >
      <NewTaskPageContent />
    </Suspense>
  );
}
