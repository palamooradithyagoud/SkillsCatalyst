"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getRoadmapCardById, getRoadmapLessonGroups } from "@/data/roadmaps";
import UnitStudioLearnView from "@/components/roadmaps/learn/UnitStudioLearnView";

function RoadmapLearnContent() {
  const params = useParams<{ id: string }>();
  const roadmapId = typeof params?.id === "string" ? params.id : "";
  const roadmap = getRoadmapCardById(roadmapId);
  const groups = getRoadmapLessonGroups(roadmapId);

  if (!roadmap || groups.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-5">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
          Roadmap Lesson Not Found
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
          The requested roadmap lesson workspace could not be located.
        </p>
        <div>
          <Link
            href="/roadmaps"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-900 dark:bg-[#D5FF38] text-white dark:text-[#0D0F12] font-bold text-xs sm:text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Roadmaps</span>
          </Link>
        </div>
      </div>
    );
  }

  const title = roadmap.titleAccent
    ? `${roadmap.titleAccent} ${roadmap.titlePrimary}`
    : roadmap.titlePrimary;

  return <UnitStudioLearnView roadmapId={roadmap.id} roadmapTitle={title} />;
}

export default function RoadmapLearnPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto py-20 flex items-center justify-center">
          <Loader2 className="w-7 h-7 text-[#D5FF38] animate-spin" />
        </div>
      }
    >
      <RoadmapLearnContent />
    </Suspense>
  );
}
