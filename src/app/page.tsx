"use client";

import { useEffect } from "react";
import { useAppStore, type View } from "@/lib/store";
import { registerSessionExpiredHandler } from "@/lib/api";
import { Nav } from "@/components/app/nav";
import { LandingView } from "@/components/app/landing-view";
import { AuthView } from "@/components/app/auth-view";
import { SubmitView } from "@/components/app/submit-view";
import { MineView } from "@/components/app/mine-view";
import { WallView } from "@/components/app/wall-view";
import { AdminModerationView } from "@/components/app/admin-moderation-view";
import { AdminAnalyticsView } from "@/components/app/admin-analytics-view";
import { AdminUsersView } from "@/components/app/admin-users-view";
import { AccountView } from "@/components/app/account-view";
import { Loader2 } from "lucide-react";

// The single-page app shell: shows the Nav on top, routes between views based on the store's `view` value, and runs global side effects (auth hydration, session-expired handling, notification polling, route guards).
export default function Home() {
  // hydrated = true once we've read the user from the httpOnly cookie on mount.
  const hydrated = useAppStore((s) => s.hydrated);
  const user = useAppStore((s) => s.user);
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const hydrate = useAppStore((s) => s.hydrate);

  // On first mount, hydrate the auth state from the httpOnly cookie.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Wire the global axios 401 interceptor to the store so that when any data
  // endpoint (recipients, appreciations, admin, …) rejects the session, the
  // stale user is cleared and the user is sent back to sign-in instead of
  // being left stuck on a page showing "Unauthorized".
  useEffect(() => {
    const handleSessionExpired = useAppStore.getState().handleSessionExpired;
    registerSessionExpiredHandler(handleSessionExpired);
    return () => registerSessionExpiredHandler(() => {});
  }, []);

  // Poll for status-change notifications for the logged-in user (non-admins).
  // Lightweight: returns at most 25 items, only when changes exist. Polls
  // every 30s; cleans up on logout. The first fetch happens right after
  // hydrate() so the bell shows its count immediately.
  const fetchNotifications = useAppStore((s) => s.fetchNotifications);
  useEffect(() => {
    if (!hydrated || !user || user.role === "admin") return;
    void fetchNotifications();
    const id = setInterval(() => void fetchNotifications(), 30_000);
    return () => clearInterval(id);
  }, [hydrated, user, fetchNotifications]);

  // Route guards:
  // 1. Logged-out user holding a view that requires auth -> send to auth.
  // 2. Non-admin holding an admin-* view -> send to wall.
  // 3. Admin holding submit/mine (non-admin actions) -> send to moderation.
  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      const authedViews: View[] = [
        "submit",
        "mine",
        "account",
        "admin-moderation",
        "admin-analytics",
        "admin-users",
      ];
      if (authedViews.includes(view)) {
        setView("auth");
      }
      return;
    }
    if (user.role === "admin") {
      if (view === "submit") {
        setView("admin-moderation");
      }
    } else {
      const adminViews: View[] = [
        "admin-moderation",
        "admin-analytics",
        "admin-users",
      ];
      if (adminViews.includes(view)) {
        setView("wall");
      }
    }
  }, [hydrated, user, view, setView]);

  // Picks which view component to render based on the current `view` value.
  const renderView = () => {
    switch (view) {
      case "landing":
        return <LandingView />;
      case "auth":
        return <AuthView />;
      case "submit":
        if (!user || user.role === "admin") return null;
        return <SubmitView />;
      case "mine":
        if (!user) return null;
        return <MineView />;
      case "account":
        if (!user) return null;
        return <AccountView />;
      case "wall":
        return <WallView />;
      case "admin-moderation":
        if (!user || user.role !== "admin") return null;
        return <AdminModerationView />;
      case "admin-analytics":
        if (!user || user.role !== "admin") return null;
        return <AdminAnalyticsView />;
      case "admin-users":
        if (!user || user.role !== "admin") return null;
        return <AdminUsersView />;
      default:
        return <LandingView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Nav />
      <main className="flex-1 flex flex-col w-full">
        {/* While hydrating auth from the cookie, show a centered spinner. */}
        {!hydrated ? (
          <div className="flex-1 flex flex-col items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="size-8 animate-spin mb-3 text-amber-500" />
            <p className="text-sm">Loading GratiWall…</p>
          </div>
        ) : (
          renderView()
        )}
      </main>
      {/* Sticky footer with project attribution. */}
      <footer className="mt-auto border-t bg-background/60 backdrop-blur supports-[backdrop-filter]:bg-background/40">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
          <div>
            © 2026 GratiWall · Woxsen University · Campus Appreciation & Recognition
          </div>
          <div className="text-xs">Made for the Woxsen community.</div>
        </div>
      </footer>
    </div>
  );
}
