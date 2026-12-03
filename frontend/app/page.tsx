"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import SkillsCatalystLanding from "@/components/landing/SkillsCatalystLanding";

function hasSupabaseAuthCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((cookie) => cookie.trim().startsWith("sb-"));
}

export default function Home() {
  const { session, isLoading } = useAuth();
  const router = useRouter();
  const [isCheckingRedirect, setIsCheckingRedirect] = useState(false);

  useEffect(() => {
    let active = true;

    const verifyAndRedirect = async (forceFullNavigation: boolean) => {
      if (typeof document !== "undefined" && document.cookie.includes("sc_recovery_flow=true")) {
        if (active) setIsCheckingRedirect(false);
        return;
      }

      if (session) {
        if (active) setIsCheckingRedirect(true);
        router.replace("/dashboard");
        return;
      }

      if (!hasSupabaseAuthCookie()) {
        if (active) setIsCheckingRedirect(false);
        return;
      }

      if (active) setIsCheckingRedirect(true);
      try {
        const { data } = await supabase.auth.getUser();
        if (!active) return;
        if (data?.user) {
          if (forceFullNavigation && typeof window !== "undefined") {
            window.location.replace("/dashboard");
          } else {
            router.replace("/dashboard");
          }
          return;
        }
      } catch {}

      if (active) setIsCheckingRedirect(false);
    };

    if (isLoading && hasSupabaseAuthCookie()) {
      setIsCheckingRedirect(true);
    }

    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        void verifyAndRedirect(true);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && !session) {
        void verifyAndRedirect(true);
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (!isLoading) {
      if (session) {
        setIsCheckingRedirect(true);
        router.replace("/dashboard");
      } else {
        setIsCheckingRedirect(false);
      }
    }

    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [session, isLoading, router]);

  // Avoid flashing the landing page when redirecting authenticated users or checking an active cookie
  if (isCheckingRedirect || (!isLoading && session)) {
    return (
      <div style={{ width: "100%", minHeight: "100vh", backgroundColor: "#06070d" }} />
    );
  }

  return <SkillsCatalystLanding />;
}

