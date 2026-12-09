"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { PrepCategory } from "@/components/PlacementPrepModal";

const PlacementPrepModal = dynamic(() => import("@/components/PlacementPrepModal"), {
  ssr: false,
  loading: () => (
    <div className="max-w-5xl mx-auto w-full space-y-6 animate-pulse">
      <div className="h-36 rounded-[24px] bg-slate-100 dark:bg-[#181B21] border border-slate-200 dark:border-[#2C313C]" />
      <div className="h-14 rounded-2xl bg-slate-100 dark:bg-[#18191F] border border-slate-200 dark:border-neutral-800" />
      <div className="h-80 rounded-2xl bg-slate-100 dark:bg-[#18191F] border border-slate-200 dark:border-neutral-800" />
    </div>
  ),
});

interface CareerCategoryPrepPageProps {
  category: Exclude<PrepCategory, "All">;
}

export default function CareerCategoryPrepPage({ category }: CareerCategoryPrepPageProps) {
  const router = useRouter();

  return (
    <div className="w-full">
      <PlacementPrepModal
        isOpen={true}
        embedded={true}
        initialCategory={category}
        onClose={() => router.push("/career")}
      />
    </div>
  );
}
