"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ListTodo,
  Plus,
  Loader2,
  AlertCircle,
  RotateCcw,
  Search,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import {
  Task,
  TaskFilterOptions,
  TaskView,
  UpdateTaskPayload,
} from "@/types/task";
import {
  fetchTasks,
  updateTask,
  deleteTask,
  createSubtask,
  updateSubtask,
  deleteSubtask,
} from "@/lib/api/tasks";
import {
  calculateTaskMetrics,
  filterAndSortTasks,
  isDueToday,
  isUpcoming,
  isOverdue,
} from "@/lib/tasks/dateUtils";

import TaskDashboardOverview from "@/components/tasks/TaskDashboardOverview";
import TaskViewTabs from "@/components/tasks/TaskViewTabs";
import TaskCard from "@/components/tasks/TaskCard";
import TaskCalendarView from "@/components/tasks/TaskCalendarView";
import TasksBottomNav, { TasksPageSection } from "@/components/tasks/TasksBottomNav";
import TaskDetailDrawer from "@/components/tasks/TaskDetailDrawer";
import DeleteConfirmDialog from "@/components/tasks/DeleteConfirmDialog";

const DEFAULT_FILTERS: TaskFilterOptions = {
  search: "",
  status: "all",
  priority: "all",
  category: "all",
  completion: "all",
  sortBy: "created_at",
  sortOrder: "desc",
  view: "all",
};

export default function TasksPage() {
  const router = useRouter();
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user_id;
  const queryClient = useQueryClient();

  // State
  const [pageSection, setPageSection] = useState<TasksPageSection>("todo");
  const [activeView, setActiveView] = useState<TaskView>("all");
  const [filters, setFilters] = useState<TaskFilterOptions>(DEFAULT_FILTERS);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries
  const {
    data: allTasks = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["tasks", userId],
    queryFn: () => fetchTasks(),
    enabled: !!userId,
  });

  // Calculate metrics directly from actual authorized records
  const metrics = useMemo(() => {
    return calculateTaskMetrics(allTasks);
  }, [allTasks]);

  // Calculate tab counts
  const tabCounts = useMemo(() => {
    const todayCount = allTasks.filter(
      (t) => t.status !== "completed" && isDueToday(t.due_at)
    ).length;
    const upcomingCount = allTasks.filter(
      (t) => t.status !== "completed" && isUpcoming(t.due_at)
    ).length;
    const inProgressCount = allTasks.filter(
      (t) => t.status === "in_progress"
    ).length;
    const completedCount = allTasks.filter(
      (t) => t.status === "completed"
    ).length;
    const pastDueCount = allTasks.filter(
      (t) => isOverdue(t.due_at, t.status)
    ).length;

    return {
      all: allTasks.length,
      today: todayCount,
      upcoming: upcomingCount,
      in_progress: inProgressCount,
      completed: completedCount,
      past_due: pastDueCount,
    };
  }, [allTasks]);

  // Filtered & sorted tasks based on active view and filters
  const visibleTasks = useMemo(() => {
    const combinedOptions: TaskFilterOptions = {
      ...filters,
      view: activeView,
    };
    return filterAndSortTasks(allTasks, combinedOptions);
  }, [allTasks, filters, activeView]);

  // Keep selectedTask in sync when allTasks data updates
  const activeDetailTask = useMemo(() => {
    if (!selectedTask) return null;
    return allTasks.find((t) => t.id === selectedTask.id) || selectedTask;
  }, [allTasks, selectedTask]);

  // Mutations
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTaskPayload }) =>
      updateTask(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
      if (selectedTask?.id === updated.id) {
        setSelectedTask(updated);
      }
      setActionError(null);
    },
    onError: (err: unknown) => {
      setActionError(err instanceof Error ? err.message : "Failed to update task.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
      if (selectedTask?.id === deletedId) {
        setSelectedTask(null);
      }
      setTaskToDelete(null);
      setActionError(null);
    },
    onError: (err: unknown) => {
      setActionError(err instanceof Error ? err.message : "Failed to delete task.");
    },
  });

  // Subtask mutations
  const createSubtaskMutation = useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      createSubtask({ task_id: taskId, title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
    },
  });

  const updateSubtaskMutation = useMutation({
    mutationFn: ({
      subtaskId,
      taskId,
      isCompleted,
      title,
    }: {
      subtaskId: string;
      taskId: string;
      isCompleted: boolean;
      title?: string;
    }) =>
      updateSubtask(subtaskId, taskId, {
        is_completed: isCompleted,
        ...(title ? { title } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
    },
  });

  const deleteSubtaskMutation = useMutation({
    mutationFn: ({ subtaskId, taskId }: { subtaskId: string; taskId: string }) =>
      deleteSubtask(subtaskId, taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
    },
  });

  // Action Handlers
  const handleToggleStatus = (task: Task) => {
    const nextStatus = task.status === "completed" ? "todo" : "completed";
    updateMutation.mutate({
      id: task.id,
      payload: { status: nextStatus },
    });
  };

  const handleOpenCreateModal = () => {
    router.push("/tasks/new");
  };

  const handleOpenEditModal = (task: Task) => {
    router.push(`/tasks/new?edit=${encodeURIComponent(task.id)}`);
  };

  const handleViewChange = (view: TaskView) => {
    setActiveView(view);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  // Section title based on active view
  const sectionTitle = useMemo(() => {
    if (activeView === "today") return "Today's tasks";
    if (activeView === "completed") return "Completed tasks";
    if (activeView === "upcoming") return "Upcoming tasks";
    if (activeView === "past_due") return "Past Due tasks";
    if (activeView === "in_progress") return "In Progress tasks";
    return "All tasks";
  }, [activeView]);

  return (
    <div className="relative min-h-screen bg-black text-neutral-100 font-sans pb-24 md:pb-24 selection:bg-[#D5FF38]/30">
      <div className="w-full max-w-[1060px] xl:max-w-[1100px] mx-auto px-0.5 sm:px-4 md:px-6 pt-0 space-y-3.5 sm:space-y-4">
        {/* ── Headline: Full-width clean alignment (mobile uses Back in top MobileNav bar) ── */}
        <header data-testid="tasks-page-header" className="pt-1 sm:pt-0 space-y-1.5">
          <h1 className="text-[28px] sm:text-4xl font-black leading-tight text-[#15192B] dark:text-white tracking-tight">
            Your tasks
          </h1>
          <p className="text-[13px] sm:text-sm text-[#7A82A6] dark:text-neutral-400 font-medium leading-relaxed max-w-2xl">
            Organize study sessions, assignments, coding practice, and project milestones.
          </p>
        </header>

        {/* ── Action Error Alert ── */}
        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded-[20px] bg-rose-50 border border-rose-200 text-rose-800 dark:bg-[#18191F] dark:border-rose-900/60 dark:text-rose-200 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs text-rose-700 hover:text-rose-900 dark:text-rose-300 dark:hover:text-white underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {pageSection === "calendar" && !isLoading && !isAuthLoading && !isError ? (
          <TaskCalendarView tasks={allTasks} />
        ) : (
          <>
            {/* ── 1. Bento Task Overview (Manage Tasks, Upcoming Task, Due Today) ── */}
            <TaskDashboardOverview
              metrics={metrics}
              upcomingCount={tabCounts.upcoming}
              activeView={activeView}
              onViewChange={handleViewChange}
            />

            {/* ── 2. Filter Pills Tabs (All Tasks, In Progress, Completed, etc.) ── */}
            <TaskViewTabs
              activeView={activeView}
              onSelectView={handleViewChange}
              counts={tabCounts}
            />

            {/* ── 3. Section Header: Active View Name & "View All" ── */}
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {sectionTitle}
              </h2>
              <button
                type="button"
                onClick={() => handleViewChange("all")}
                className="text-xs sm:text-sm font-bold text-neutral-300 hover:text-[#D5FF38] hover:underline cursor-pointer transition-colors"
              >
                View All
              </button>
            </div>

            {/* ── 4. Main Tasks Content Area ── */}
            <div className="space-y-3">
              {isLoading || isAuthLoading ? (
                <div className="py-16 text-center space-y-3 bg-[#161719] rounded-[28px] border border-[#26272B] shadow-none">
                  <Loader2 className="w-7 h-7 text-[#D5FF38] animate-spin mx-auto" />
                  <p className="text-xs sm:text-sm font-semibold text-neutral-400">
                    Loading your tasks...
                  </p>
                </div>
              ) : isError ? (
                <div className="py-12 text-center space-y-3 bg-[#161719] rounded-[28px] border border-rose-500/40 p-6 shadow-none">
                  <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Unable to load tasks
                  </h3>
                  <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                    {error instanceof Error ? error.message : "A database connectivity issue occurred."}
                  </p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#222428] border border-[#2E3036] text-neutral-200 hover:text-[#D5FF38] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Try again</span>
                  </button>
                </div>
              ) : allTasks.length === 0 ? (
                /* Empty Database State */
                <div className="py-16 text-center space-y-3 bg-[#161719] rounded-[28px] border border-[#26272B] p-6 shadow-none">
                  <div className="w-12 h-12 rounded-full bg-[#222428] border border-[#2E3036] text-[#D5FF38] flex items-center justify-center mx-auto">
                    <ListTodo className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    No tasks yet
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-400 max-w-md mx-auto">
                    Your to-do list is empty. Create tasks with due dates, priorities, time ranges, and study buddies to keep your prep on track.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#111315] bg-[#D5FF38] hover:bg-[#c8f526] shadow-none transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Create your first task</span>
                  </button>
                </div>
              ) : visibleTasks.length === 0 ? (
                /* No Search/Filter Results State */
                <div className="py-12 text-center space-y-3 bg-[#161719] rounded-[28px] border border-[#26272B] p-6 shadow-none">
                  <div className="w-10 h-10 rounded-full bg-[#222428] border border-[#2E3036] text-neutral-400 flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    No matching tasks found
                  </h3>
                  <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                    No tasks match your selected view or active filter parameters.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#222428] border border-[#2E3036] text-neutral-200 hover:text-[#D5FF38] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset filters</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggleStatus={handleToggleStatus}
                      onOpenDetails={(t) => setSelectedTask(t)}
                      onEdit={handleOpenEditModal}
                      onDelete={(t) => setTaskToDelete(t)}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Dedicated Tasks Bottom Nav Bar: To-Do, Calendar, New Task ── */}
      {!selectedTask && !taskToDelete && (
        <TasksBottomNav
          activeSection={pageSection}
          onSelectSection={setPageSection}
          onNewTask={handleOpenCreateModal}
        />
      )}

      {/* ── Detail Drawer & Delete Dialog ── */}

      <TaskDetailDrawer
        task={activeDetailTask}
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        onToggleStatus={handleToggleStatus}
        onEditTask={(t) => {
          setSelectedTask(null);
          handleOpenEditModal(t);
        }}
        onDeleteTask={(t) => {
          setSelectedTask(null);
          setTaskToDelete(t);
        }}
        onCreateSubtask={async (taskId, title) => {
          await createSubtaskMutation.mutateAsync({ taskId, title });
        }}
        onUpdateSubtask={async (subtaskId, taskId, isCompleted, title) => {
          await updateSubtaskMutation.mutateAsync({
            subtaskId,
            taskId,
            isCompleted,
            title,
          });
        }}
        onDeleteSubtask={async (subtaskId, taskId) => {
          await deleteSubtaskMutation.mutateAsync({ subtaskId, taskId });
        }}
      />

      <DeleteConfirmDialog
        isOpen={Boolean(taskToDelete)}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${taskToDelete?.title}"? All associated subtasks will also be deleted.`}
        isDeleting={deleteMutation.isPending}
        onConfirm={async () => {
          if (taskToDelete) {
            await deleteMutation.mutateAsync(taskToDelete.id);
          }
        }}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
