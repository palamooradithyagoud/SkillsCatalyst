import React, { Suspense } from "react";
import FriendsHubView from "@/components/social/FriendsHubView";

function FriendsPageContent({ tab }: { tab?: string }) {
  const validTabs = ["discover", "mutual", "following", "followers", "leaderboard"] as const;
  const resolved = validTabs.find((t) => t === tab) || "discover";
  return <FriendsHubView initialTab={resolved} />;
}

export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  return (
    <Suspense fallback={null}>
      <FriendsPageContent tab={sp?.tab} />
    </Suspense>
  );
}
