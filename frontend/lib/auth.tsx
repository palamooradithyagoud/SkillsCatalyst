"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { sendWelcomeEmail, syncDailyLoginStreak } from "@/lib/api";

const SESSION_KEY = "skillscatalyst_user_session";

export type UserRole = "owner" | "admin" | "student";
export type AppMode = "student" | "admin";

export interface UserSession {
  email?: string;
  user_id: string;
  name?: string;
  loggedInAt: string;
  emailConfirmed?: boolean;
  role: UserRole;
}

interface AuthContextValue {
  session: UserSession | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  unverifiedEmail: string | null;
  role: UserRole;
  isOwner: boolean;
  isAdmin: boolean;
  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;
  login: (email: string, userId: string, name?: string, role?: UserRole) => void;
  logout: () => Promise<void>;
  clearUnverifiedEmail: () => void;
  setUnverifiedEmail: (email: string | null) => void;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  isLoading: true,
  isLoggingOut: false,
  unverifiedEmail: null,
  role: "student",
  isOwner: false,
  isAdmin: false,
  appMode: "student",
  setAppMode: () => {},
  login: () => {},
  logout: async () => {},
  clearUnverifiedEmail: () => {},
  setUnverifiedEmail: () => {},
});

function isPublicPathname(pathname: string | null): boolean {
  if (!pathname) return false;
  const isCareerPathPage = pathname === "/career-path" || pathname.startsWith("/career-path/");
  return (
    pathname === "/login" ||
    pathname === "/" ||
    pathname === "/signup" ||
    pathname === "/reset-password" ||
    pathname === "/pricing" ||
    pathname.startsWith("/pricing/") ||
    isCareerPathPage ||
    pathname.startsWith("/verify") ||
    pathname.startsWith("/certificate-preview") ||
    pathname.startsWith("/career/resume-builder") ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/terms") ||
    pathname.startsWith("/cookie") ||
    pathname.startsWith("/support") ||
    pathname.startsWith("/ai-mentor")
  );
}

function clearSupabaseAuthCookies(): void {
  if (typeof document === "undefined") return;
  try {
    const cookies = document.cookie ? document.cookie.split(";") : [];
    const hostname = typeof window !== "undefined" ? window.location.hostname : "";
    const hostParts = hostname ? hostname.split(".") : [];
    const domainCandidates = ["", hostname];
    if (hostParts.length >= 2) {
      const apex = hostParts.slice(-2).join(".");
      domainCandidates.push(`.${apex}`, apex);
    }

    for (const cookie of cookies) {
      const eqIdx = cookie.indexOf("=");
      const name = (eqIdx >= 0 ? cookie.slice(0, eqIdx) : cookie).trim();
      if (!name || (!name.startsWith("sb-") && name !== "sc_recovery_flow")) continue;

      for (const domain of domainCandidates) {
        const domainAttr = domain ? `; domain=${domain}` : "";
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/${domainAttr}`;
      }
    }
  } catch {}
}

// In-memory set to prevent duplicate dispatches/profile syncs caused by React re-renders or mounts
const _welcomeEmailDispatched = new Set<string>();
const _profileSyncedToday = new Set<string>();

// Helper function to sync authenticated user to Supabase user_academic_profile & user_progress
// Triggers one-time welcome email dispatch; backend database enforces single-dispatch idempotency
async function syncUserToSupabase(
  userId: string,
  email: string,
  name?: string,
  createdAt?: string,
  lastSignInAt?: string,
  forceSignup: boolean = false
) {
  const fullName = name || email.split("@")[0] || "Learner";

  // Identify whether this is the user's initial onboarding session
  let isSignupSession = forceSignup;
  if (!isSignupSession && createdAt && lastSignInAt) {
    try {
      const createdMs = new Date(createdAt).getTime();
      const lastSignInMs = new Date(lastSignInAt).getTime();
      // On genuine first-time signup/OAuth, created_at and last_sign_in_at are virtually simultaneous
      if (Math.abs(lastSignInMs - createdMs) < 15000) {
        isSignupSession = true;
      }
    } catch {}
  }

  // Trigger one-time welcome email (backend enforces database idempotency & unique constraint)
  if (!_welcomeEmailDispatched.has(userId) && email && email.includes("@")) {
    _welcomeEmailDispatched.add(userId);
    sendWelcomeEmail({
      is_signup: isSignupSession,
      full_name: fullName,
      user_id: userId,
      email: email.trim(),
    }).catch((err) => console.warn("Welcome email notice:", err));
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dailySyncKey = `sc_profile_synced_${userId}_${todayStr}`;
  if (!forceSignup) {
    if (_profileSyncedToday.has(dailySyncKey)) {
      return;
    }
    try {
      if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(dailySyncKey) === "1") {
        _profileSyncedToday.add(dailySyncKey);
        return;
      }
    } catch {}
  }

  // Mark synced before awaiting network calls so concurrent mounts coalesce immediately
  _profileSyncedToday.add(dailySyncKey);
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(dailySyncKey, "1");
    }
  } catch {}

  // Single session lookup reused for both profile ensures
  let hasActiveSession = false;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    hasActiveSession = sessionData?.session?.user?.id === userId;
  } catch {}

  if (hasActiveSession) {
    try {
      await supabase.from("user_academic_profile").upsert(
        {
          user_id: userId,
          full_name: fullName,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id", ignoreDuplicates: true }
      );
    } catch (err) {
      console.warn("Failed to sync user_academic_profile:", err);
    }

    try {
      await syncDailyLoginStreak(userId);
    } catch (err) {
      console.warn("Failed to sync daily login streak:", err);
    }

    try {
      await supabase.from("user_coding_profiles").upsert(
        {
          user_id: userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id", ignoreDuplicates: true }
      );
    } catch (err) {
      console.warn("Failed to sync user_coding_profiles:", err);
    }
  }
}


export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isLoggingOutRef = useRef(false);
  const [unverifiedEmail, setUnverifiedEmailState] = useState<string | null>(null);
  const [appMode, setAppModeState] = useState<AppMode>("student");
  const router = useRouter();
  const pathname = usePathname();

  const setAndStoreSession = useCallback(
    async (
      email: string,
      userId: string,
      name?: string,
      confirmed: boolean = true,
      createdAt?: string,
      lastSignInAt?: string,
      forceSignup: boolean = false,
      role: UserRole = "student"
    ) => {
      const resolvedName = name || email.split("@")[0];

      // Preserve referential equality if session payload has not changed
      setSession((prev) => {
        if (
          prev &&
          prev.user_id === userId &&
          prev.email === email &&
          prev.role === role &&
          prev.name === resolvedName &&
          prev.emailConfirmed === confirmed
        ) {
          return prev;
        }
        return {
          email,
          user_id: userId,
          name: resolvedName,
          loggedInAt: prev?.loggedInAt || new Date().toISOString(),
          emailConfirmed: confirmed,
          role,
        };
      });

      setUnverifiedEmailState(null);

      if (role === "owner" || role === "admin") {
        const savedMode = typeof window !== "undefined" ? localStorage.getItem("sc_owner_mode") : null;
        if (savedMode === "admin" || (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"))) {
          setAppModeState((prev) => (prev === "admin" ? prev : "admin"));
        } else {
          setAppModeState((prev) => (prev === "student" ? prev : "student"));
        }
      } else {
        setAppModeState((prev) => (prev === "student" ? prev : "student"));
      }

      // Async database storage & new-user welcome email dispatch
      syncUserToSupabase(userId, email, name, createdAt, lastSignInAt, forceSignup);
    },
    []
  );

  const clearSessionLocal = useCallback(() => {
    setSession(null);
    setAppModeState("student");
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem("sc_owner_mode");
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("skillscatalyst_") || key.startsWith("sc_") || key.startsWith("sb-"))) {
          localStorage.removeItem(key);
        }
      }
    } catch {}
  }, []);

  // Initialize auth state on mount
  useEffect(() => {
    let mounted = true;

    async function applySupabaseUser(supaUser: NonNullable<Session["user"]>): Promise<void> {
      const isEmailProvider = supaUser.app_metadata?.provider === "email";
      const isConfirmed = !!supaUser.email_confirmed_at;

      if (isEmailProvider && !isConfirmed) {
        if (mounted) {
          setUnverifiedEmailState(supaUser.email || null);
          clearSessionLocal();
          setIsLoading(false);
        }
        return;
      }

      const userEmail = supaUser.email || "";
      const userId = supaUser.id;
      const userName =
        supaUser.user_metadata?.full_name ||
        supaUser.user_metadata?.name ||
        userEmail.split("@")[0];

      // Extract authoritative role from Supabase Auth app_metadata
      const rawRole = (supaUser.app_metadata?.role || "").toString().toLowerCase();
      const role: UserRole = rawRole === "owner" ? "owner" : rawRole === "admin" ? "admin" : "student";

      await setAndStoreSession(
        userEmail,
        userId,
        userName,
        true,
        supaUser.created_at,
        supaUser.last_sign_in_at,
        false,
        role
      );
      if (mounted) setIsLoading(false);
    }

    // Proactively purge any legacy Supabase tokens from localStorage (migrating to SSR cookies)
    try {
      if (typeof window !== "undefined") {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && key.startsWith("sb-")) {
            localStorage.removeItem(key);
          }
        }
      }
    } catch {}

    async function initAuth() {
      let hasLocalSession = false;
      let localSession: Session | null = null;

      // Warm up from SSR cookie session without remote Supabase Auth network storm
      try {
        const { data: localData } = await supabase.auth.getSession();
        localSession = localData?.session ?? null;
        if (localSession?.user && mounted) {
          hasLocalSession = true;
          await applySupabaseUser(localSession.user);
        }
      } catch {}

      const hasAuthCookie =
        typeof document !== "undefined" && document.cookie.includes("sb-");
      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : "";
      const isAdminPath =
        currentPath === "/admin" || currentPath.startsWith("/admin/");
      const expiresAtMs = localSession?.expires_at ? localSession.expires_at * 1000 : 0;
      const isTokenNearExpiry =
        !localSession || !expiresAtMs || expiresAtMs <= Date.now() + 10_000;

      // Fast path for 200+ concurrent student logins: when local SSR session exists and token is fresh
      // (non-admin route), avoid redundant supabase.auth.getUser() HTTP fan-out; API/JWT verifies server-side.
      if (hasLocalSession && !isAdminPath && !isTokenNearExpiry) {
        if (mounted) setIsLoading(false);
        return;
      }

      // If no local session AND no sb-* cookie exists, finish immediately without remote Auth call
      if (!hasLocalSession && !hasAuthCookie) {
        if (mounted) {
          clearSessionLocal();
          setIsLoading(false);
        }
        return;
      }

      try {
        const { data, error } = await supabase.auth.getUser();
        if (data?.user && mounted) {
          await applySupabaseUser(data.user);
          return;
        }

        const errStatus = (error as { status?: number } | null)?.status;
        const errName = (error as { name?: string } | null)?.name;
        const isExplicitAuthRejection =
          !error ||
          errStatus === 400 ||
          errStatus === 401 ||
          errStatus === 403 ||
          errName === "AuthSessionMissingError";

        if (mounted && (isExplicitAuthRejection || !hasLocalSession)) {
          clearSessionLocal();
          setIsLoading(false);
        }
        return;
      } catch (err) {
        console.warn("Error checking Supabase auth session:", err);
        if (mounted && !hasLocalSession) {
          clearSessionLocal();
        }
        if (mounted) setIsLoading(false);
      }
    }

    initAuth();

    // Listen for auth state changes (e.g. after Google OAuth callback or email sign in)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event: AuthChangeEvent, supaSession: Session | null) => {
      if (!mounted || isLoggingOutRef.current) return;

      if (supaSession?.user) {
        await applySupabaseUser(supaSession.user);
      } else {
        clearSessionLocal();
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [setAndStoreSession, clearSessionLocal]);

  // Strict route guard
  useEffect(() => {
    if (isLoading || isLoggingOutRef.current) return;

    const isLoginPage = pathname === "/login";
    const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
    const isResetPasswordPage = pathname === "/reset-password";
    const isPublicPage = isPublicPathname(pathname);

    const hasRecoveryCookie = typeof document !== "undefined" && document.cookie.includes("sc_recovery_flow=true");
    const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const isRecoveryReset = searchParams?.get("mode") === "reset" || hasRecoveryCookie;

    // If an authenticated user is in recovery flow, contain them to password reset
    if (session && hasRecoveryCookie && !isLoginPage && !isResetPasswordPage) {
      router.replace("/login?mode=reset");
      return;
    }

    if (!session && !isPublicPage) {
      router.replace("/login");
    } else if (session && isLoginPage) {
      const isStreakPending =
        typeof window !== "undefined" &&
        (sessionStorage.getItem("sc_pending_streak_modal") === "true" ||
          sessionStorage.getItem("sc_streak_showing") === "true");

      if (!isRecoveryReset && !isStreakPending) {
        router.replace((session.role === "owner" || session.role === "admin") && appMode === "admin" ? "/admin" : "/dashboard");
      }
    } else if (session && isAdminPage && session.role !== "owner" && session.role !== "admin") {
      // Normal students can NEVER access admin routes
      router.replace("/dashboard");
    }
  }, [session, isLoading, pathname, router, appMode]);

  const setAppMode = useCallback(
    (newMode: AppMode) => {
      // Authorization safeguard: only authenticated platform owner or admin can toggle Admin Mode
      if (session?.role !== "owner" && session?.role !== "admin") {
        setAppModeState("student");
        return;
      }
      setAppModeState(newMode);
      try {
        localStorage.setItem("sc_owner_mode", newMode);
      } catch {}
      if (newMode === "admin" && !pathname.startsWith("/admin")) {
        router.push("/admin");
      } else if (newMode === "student" && pathname.startsWith("/admin")) {
        router.push("/dashboard");
      }
    },
    [session?.role, pathname, router]
  );

  const login = useCallback(
    (email: string, userId: string, name?: string, role: UserRole = "student") => {
      setAndStoreSession(email, userId, name, true, undefined, undefined, false, role);
      router.replace("/dashboard");
    },
    [setAndStoreSession, router]
  );

  const queryClient = useQueryClient();

  const logout = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    setIsLoading(true);
    try {
      queryClient.clear();
      // Complete local/session signOut (with timeout fallback) BEFORE navigating to /login so middleware never sees stale sb-* cookies
      await Promise.race([
        supabase.auth.signOut({ scope: "local" }).catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {}
    clearSupabaseAuthCookies();
    clearSessionLocal();
    setAppModeState("student");
    setUnverifiedEmailState(null);
    if (typeof window !== "undefined") {
      window.location.replace("/login");
      return;
    }
    router.replace("/login");
  }, [router, queryClient, clearSessionLocal]);

  const clearUnverifiedEmail = useCallback(() => {
    setUnverifiedEmailState(null);
  }, []);

  const setUnverifiedEmail = useCallback((email: string | null) => {
    setUnverifiedEmailState(email);
  }, []);

  const isOwner = session?.role === "owner";
  const isAdmin = session?.role === "admin" || session?.role === "owner";

  const contextValue: AuthContextValue = {
    session,
    isLoading,
    isLoggingOut,
    unverifiedEmail,
    role: session?.role || "student",
    isOwner,
    isAdmin,
    appMode,
    setAppMode,
    login,
    logout,
    clearUnverifiedEmail,
    setUnverifiedEmail,
  };

  if (isLoggingOut && pathname !== "/login") {
    return (
      <AuthContext.Provider value={contextValue}>
        <div className="min-h-screen w-full bg-white dark:bg-[#06070d]" />
      </AuthContext.Provider>
    );
  }

  // On public pages (/login, /, /pricing, /career-path, /career/resume-builder, /ai-mentor, /reset-password, legal): render children immediately
  if (isPublicPathname(pathname)) {
    return (
      <AuthContext.Provider value={contextValue}>
        {children}
      </AuthContext.Provider>
    );
  }

  // On protected pages: if auth finished with no session, hold dark guard while redirect to /login executes (prevents Guest User UI)
  if (!isLoading && !session) {
    return (
      <AuthContext.Provider value={contextValue}>
        <div className="min-h-screen w-full bg-white dark:bg-[#06070d]" />
      </AuthContext.Provider>
    );
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

