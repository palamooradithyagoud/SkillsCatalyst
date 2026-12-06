import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TaskDashboardOverview from "@/components/tasks/TaskDashboardOverview";
import TaskViewTabs from "@/components/tasks/TaskViewTabs";
import TaskCard from "@/components/tasks/TaskCard";
import TasksBottomNav from "@/components/tasks/TasksBottomNav";
import TaskCalendarView from "@/components/tasks/TaskCalendarView";
import TaskModal from "@/components/tasks/TaskModal";
import TaskFormView from "@/components/tasks/TaskFormView";
import type { Task, TaskMetrics } from "@/types/task";

describe("TaskDashboardOverview 3-Card Bento Layout", () => {
  const sampleMetrics: TaskMetrics = {
    dueTodayCount: 3,
    overdueCount: 0,
    inProgressCount: 2,
    completedCount: 6,
    totalCount: 10,
    completionPercentage: 60,
  };

  it("renders three bento cards matching the 1-over-2 grid layout instead of four legacy cards", () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskDashboardOverview, {
        metrics: sampleMetrics,
        upcomingCount: 12,
        activeView: "all",
      })
    );

    assert.ok(html.includes('data-testid="task-overview-bento"'));
    assert.ok(html.includes('data-testid="overview-card-manage"'));
    assert.ok(html.includes('data-testid="overview-card-upcoming"'));
    assert.ok(html.includes('data-testid="overview-card-today"'));

    // Verifies metrics & labels rendered accurately
    assert.ok(html.includes("Manage your tasks"));
    assert.ok(html.includes("6/10"));
    assert.ok(html.includes("4 remaining (60% done)"));

    assert.ok(html.includes("Upcoming Task"));
    assert.ok(html.includes(">12<"));
    assert.ok(html.includes("Scheduled after today"));

    assert.ok(html.includes("Due Today"));
    assert.ok(html.includes(">3<"));
    assert.ok(html.includes("Due before midnight"));

    // Verifies legacy 4-card + standalone progress bar artifacts are removed
    assert.ok(!html.includes("Overall Task Completion"));
    assert.ok(!html.includes("Past Due"));
  });

  it("handles empty state and overdue messaging accurately", () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(TaskDashboardOverview, {
        metrics: {
          dueTodayCount: 0,
          overdueCount: 0,
          inProgressCount: 0,
          completedCount: 0,
          totalCount: 0,
          completionPercentage: 0,
        },
        upcomingCount: 0,
        activeView: "upcoming",
      })
    );

    assert.ok(emptyHtml.includes("0/0"));
    assert.ok(emptyHtml.includes("Add your first task to start"));
    assert.ok(emptyHtml.includes("Nothing scheduled ahead"));
    assert.ok(emptyHtml.includes("Clear for today"));

    const overdueHtml = renderToStaticMarkup(
      React.createElement(TaskDashboardOverview, {
        metrics: {
          dueTodayCount: 1,
          overdueCount: 2,
          inProgressCount: 1,
          completedCount: 2,
          totalCount: 5,
          completionPercentage: 40,
        },
        upcomingCount: 1,
        activeView: "today",
      })
    );

    assert.ok(overdueHtml.includes("2/5"));
    assert.ok(overdueHtml.includes("3 left, 2 past due"));
    assert.ok(overdueHtml.includes("2 past due"));
  });

  it("places full-width aligned header text and dedicated 3-item TasksBottomNav on /tasks", () => {
    const tasksPagePath = path.join(process.cwd(), "app", "tasks", "page.tsx");
    const source = fs.readFileSync(tasksPagePath, "utf8");

    const headerStart = source.indexOf('data-testid="tasks-page-header"');
    const headerEnd = source.indexOf("</header>", headerStart);
    const headerMarkup = source.slice(headerStart, headerEnd);

    assert.ok(headerStart !== -1 && headerEnd !== -1);
    assert.ok(!headerMarkup.includes("New Task"), 'Header must not render inline "New Task" button');
    assert.ok(!source.includes('aria-label="Go back"'), "Desktop back button must be removed from tasks page");
    assert.ok(source.includes("<TasksBottomNav"), "Page must render TasksBottomNav");
    assert.ok(source.includes("<TaskCalendarView"), "Page must render TaskCalendarView");

    const bottomNavHtml = renderToStaticMarkup(
      React.createElement(TasksBottomNav, {
        activeSection: "todo",
        onSelectSection: () => {},
        onNewTask: () => {},
      })
    );
    assert.ok(bottomNavHtml.includes('data-testid="tasks-bottom-nav"'));
    assert.ok(bottomNavHtml.includes('data-testid="tasks-nav-todo"'));
    assert.ok(bottomNavHtml.includes("To-Do"));
    assert.ok(bottomNavHtml.includes('data-testid="tasks-nav-calendar"'));
    assert.ok(bottomNavHtml.includes("Calendar"));
    assert.ok(bottomNavHtml.includes('data-testid="tasks-fab-add-btn"'));
    assert.ok(bottomNavHtml.includes("<span>New Task</span>"));
    const fabMatch = bottomNavHtml.match(/<button[^>]*data-testid="tasks-fab-add-btn"[\s\S]*?<\/button>/);
    assert.ok(fabMatch, "Expected rendered New Task button");
    assert.ok(fabMatch[0].includes("bg-[#222428]"), "New Task button must use dark charcoal background");
    assert.ok(fabMatch[0].includes("border-[#2E3036]"), "New Task button must use dark charcoal border");
    assert.ok(!fabMatch[0].includes("#D5FF38"), "New Task button must not use acid lime #D5FF38");
    assert.ok(!fabMatch[0].includes("#c8f526"), "New Task button must not use acid lime hover #c8f526");
  });

  it("renders TaskCalendarView in dark charcoal tracking completed to-dos dynamically", () => {
    const todayIso = new Date().toISOString();
    const calHtml = renderToStaticMarkup(
      React.createElement(TaskCalendarView, {
        tasks: [
          {
            id: "cal-1",
            user_id: "u1",
            title: "Mock interview review",
            description: "",
            status: "todo",
            priority: "high",
            category: "Career",
            due_at: todayIso,
            estimated_minutes: 660,
            completed_at: null,
            created_at: todayIso,
            updated_at: todayIso,
            subtasks: [],
          },
          {
            id: "cal-2",
            user_id: "u1",
            title: "Completed DSA problem",
            description: "",
            status: "completed",
            priority: "medium",
            category: "Study",
            due_at: todayIso,
            estimated_minutes: 60,
            completed_at: todayIso,
            created_at: todayIso,
            updated_at: todayIso,
            subtasks: [],
          },
        ],
      })
    );

    assert.ok(calHtml.includes('data-testid="task-calendar-view"'));
    assert.ok(calHtml.includes('data-testid="monthly-completed-todos-card"'));
    assert.ok(calHtml.includes("bg-[#161719]"), "Calendar chart card must be dark charcoal, not white");
    assert.ok(!calHtml.includes("bg-white"), "Calendar chart card must not use white background");
    assert.ok(calHtml.includes('data-testid="monthly-completed-todos-total"'));
    assert.ok(calHtml.includes("1<span"), "Monthly completed total must show 1 completed task");
    assert.ok(calHtml.includes("/2</span>"), "Monthly total denominator must show 2 total tasks");
    assert.ok(calHtml.includes("1 done"), "Active bar badge must show 1 done rather than incomplete hours");
    assert.ok(!calHtml.includes("1 hr"), "Must not hardcode 1 hr on the Y-axis");
    assert.ok(!calHtml.includes("Mock interview review"), "Calendar view must omit the bottom task list");
  });

  it("renders TaskViewTabs with dark charcoal track, solid acid-lime active tab, and no glow", () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskViewTabs, {
        activeView: "today",
        onSelectView: () => {},
        counts: {
          all: 5,
          today: 2,
          completed: 1,
          upcoming: 1,
          past_due: 0,
          in_progress: 1,
        },
      })
    );

    assert.ok(html.includes('data-testid="task-view-tabs"'));
    assert.ok(html.includes("bg-[#161719]"), "Tablist background must be dark charcoal");
    assert.ok(html.includes("bg-[#D5FF38]"), "Active tab must be filled with acid lime #D5FF38");
    assert.ok(html.includes("shadow-none"), "Tabs must render without shadow/glow");
    assert.ok(!html.includes("#B892FF"), "Must remove purple glow/borders from tabs");
    assert.ok(!html.includes("rgba(184,146,255"), "Must remove purple box-shadow glow");
  });

  it("renders TaskCard in matte dark charcoal without purple gradients, frosted glass, or glow", () => {
    const sampleTask: Task = {
      id: "task-1",
      user_id: "u1",
      title: "complete the python course",
      description: "python basic",
      status: "in_progress",
      priority: "high",
      category: "Study",
      due_at: new Date().toISOString(),
      time_range: "Today at 9:00 PM",
      estimated_minutes: 660,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      subtasks: [
        {
          id: "sub-1",
          task_id: "task-1",
          user_id: "u1",
          title: "Intro",
          is_completed: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    };

    const html = renderToStaticMarkup(
      React.createElement(TaskCard, {
        task: sampleTask,
        onToggleStatus: () => {},
        onOpenDetails: () => {},
        onEdit: () => {},
        onDelete: () => {},
      })
    );

    assert.ok(html.includes('data-testid="task-card"'));
    assert.ok(html.includes('data-testid="task-card-toggle-btn"'), "Redesigned card must provide direct completion toggle");
    assert.ok(html.includes("bg-[#161719]"), "TaskCard must use solid dark charcoal");
    assert.ok(html.includes("bg-[#D5FF38]"), "TaskCard progress bar must use solid acid lime");
    assert.ok(html.includes("shadow-none"), "TaskCard must render without glow shadows");
    assert.ok(!html.includes("Stay connected, effortlessly"), "TaskCard must not show fake placeholder descriptions");
    assert.ok(!html.includes("#B892FF"), "Must remove purple colors from TaskCard");
    assert.ok(!html.includes("#C4A1FF"), "Must remove purple icon/hover colors from TaskCard");
    assert.ok(!html.includes("#D8B4FE"), "Must remove purple gradients from TaskCard");
    assert.ok(!html.includes("rgba(184,146,255"), "Must remove purple box-shadow glow from TaskCard");

    const tasksPageSource = fs.readFileSync(path.join(process.cwd(), "app", "tasks", "page.tsx"), "utf8");
    assert.ok(!tasksPageSource.includes("blur-3xl"), "Must remove ambient purple blur glow from /tasks");
  });

  it("renders TaskModal cleanly without Study Buddies section or purple gradients", () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );

    assert.ok(html.includes('data-testid="task-modal"'));
    assert.ok(html.includes("Create New Task"));
    assert.ok(html.includes("bg-[#161719]"), "Modal surface must use matte dark charcoal");
    assert.ok(html.includes("focus:border-white/45"), "Inputs must use neutral monochrome focus border");
    assert.ok(!html.includes("#D5FF38"), "Must remove acid lime #D5FF38 from TaskModal");
    assert.ok(!html.includes("#c8f526"), "Must remove acid lime hover #c8f526 from TaskModal");
    assert.ok(!html.includes("Study Buddies"), "Must remove Study Buddies section");
    assert.ok(!html.includes("Coming Soon"), "Must remove Coming Soon placeholder block");
    assert.ok(!html.includes("#B892FF"), "Must remove purple focus/accent tokens from TaskModal");
    assert.ok(!html.includes("#C4A1FF"), "Must remove purple icons from TaskModal");
    assert.ok(!html.includes("#5D64D9"), "Must remove indigo/purple accent tokens from TaskModal");
    assert.ok(!html.includes("bg-gradient"), "Must remove gradients from TaskModal");
    assert.ok(!html.includes("backdrop-blur"), "Must remove modal backdrop blur");
    assert.ok(html.includes("z-[80]"), "Modal overlay must render above top nav header");
  });

  it("renders TaskFormView cleanly for the dedicated /tasks/new page route", () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskFormView, {
        variant: "page",
        onCancel: () => {},
        onSubmit: async () => {},
      })
    );

    assert.ok(html.includes('data-testid="task-form-page"'));
    assert.ok(html.includes('data-testid="task-form-submit-btn"'));
    assert.ok(html.includes("bg-[#161719]"));
    assert.ok(html.includes("focus:border-white/45"));
    assert.ok(!html.includes("#D5FF38"), "Must remove acid lime #D5FF38 from TaskFormView");
    assert.ok(!html.includes("#c8f526"), "Must remove acid lime hover #c8f526 from TaskFormView");
    assert.ok(!html.includes("Study Buddies"));
    assert.ok(!html.includes("#B892FF"));

    const newTaskPageSource = fs.readFileSync(path.join(process.cwd(), "app", "tasks", "new", "page.tsx"), "utf8");
    assert.ok(!newTaskPageSource.includes("#D5FF38"), "Must remove acid lime #D5FF38 from /tasks/new page");
    assert.ok(!newTaskPageSource.includes("#c8f526"), "Must remove acid lime hover #c8f526 from /tasks/new page");

    const tasksPageSource = fs.readFileSync(path.join(process.cwd(), "app", "tasks", "page.tsx"), "utf8");
    assert.ok(tasksPageSource.includes('router.push("/tasks/new")'), "New Task must route to /tasks/new");
    assert.ok(tasksPageSource.includes("/tasks/new?edit="), "Edit Task must route to /tasks/new?edit=");
  });
});
