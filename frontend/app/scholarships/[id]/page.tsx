"use client";

import React, { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { fetchStudentScholarshipById } from "@/lib/api/scholarships";
import ScholarshipDetailView from "@/components/explore/ScholarshipDetailView";

interface ScholarshipDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ScholarshipDetailPage({ params }: ScholarshipDetailPageProps) {
  const router = useRouter();
  const resolvedParams = use(params);
  const scholarshipId = resolvedParams.id;

  const {
    data: scholarship,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["student-scholarship", scholarshipId],
    queryFn: () => fetchStudentScholarshipById(scholarshipId),
    staleTime: 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:px-10 space-y-6 animate-pulse">
        <div className="h-9 bg-slate-200 dark:bg-[#14171D] rounded-full w-32" />
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,340px)_1fr] lg:grid-cols-[400px_1fr] gap-6 md:gap-10">
          <div className="aspect-[4/3] sm:aspect-square bg-slate-200 dark:bg-[#14171D] rounded-[24px]" />
          <div className="space-y-4">
            <div className="h-6 bg-slate-200 dark:bg-[#14171D] rounded-full w-40" />
            <div className="h-9 bg-slate-200 dark:bg-[#14171D] rounded w-3/4" />
            <div className="h-4 bg-slate-200 dark:bg-[#14171D] rounded w-1/2" />
            <div className="h-11 bg-slate-200 dark:bg-[#14171D] rounded-full w-36" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !scholarship) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 text-center bg-white dark:bg-[#111317] rounded-3xl border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-black text-slate-900 dark:text-white">Scholarship Not Available</h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 leading-relaxed">
          {error instanceof Error ? error.message : "This scholarship is either in draft status, expired, or does not exist."}
        </p>
        <div className="pt-2">
          <Link
            href="/explore?tab=scholarships"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D5FF38] text-[#0D0F12] text-xs font-black hover:brightness-105 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Scholarships</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ScholarshipDetailView
      scholarship={scholarship}
      onBack={() => router.push("/explore?tab=scholarships")}
    />
  );
}
