"use client";

import React from "react";
import { useParams } from "next/navigation";
import PublicProfileShowcase from "@/components/social/PublicProfileShowcase";

export default function PublicProfileRoutePage() {
  const params = useParams<{ username: string }>();
  const rawIdentifier = params?.username ? decodeURIComponent(String(params.username)) : "";

  return <PublicProfileShowcase identifier={rawIdentifier} />;
}
