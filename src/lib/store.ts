import { create } from "zustand";
import { api, getStoredToken, setStoredToken } from "@/lib/api";
import type { Role } from "@/lib/constants";

// The set of views (screens) the single-page app can switch between.
export type View =
  | "landing"
  | "auth"
  | "submit"
  | "mine"
  | "wall"
  | "account"
  | "admin-moderation"
  | "admin-analytics"
  | "admin-users";

// The logged-in user as the frontend sees them. Includes the user's own email
// (shown only on the account page) but never anyone else's.
export interface AppUser {
  id: string;
  email: string; // shown only to the user themselves (account page)
  fullName: string;
  role: Role;
  program?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  department?: string | null;
  designation?: string | null;
  studentId?: string | null;
  facultyStaffId?: string | null;
}

/** A status-change notification for the logged-in user (one of their sent
 *  appreciations was approved/rejected/flagged by an admin since they last
 *  visited "My Appreciations"). */
export interface StatusUpdate {
  id: string;
  message: string;
  category: string;
  categoryLabel: string;
  status: string; // approved | rejected | flagged
  statusLabel: string;
  moderationReason?: string | null;
  moderatedAt: string | null;
  recipient: {
    id: string;
    fullName: string;
    role: Role;
    program?: string | null;
    yearOfStudy?: string | null;
    section?: string | null;
    department?: string | null;
    designation?: string | null;
  };
}

// The full shape of the Zustand store: the data it holds plus the actions that can change it.
interface AppState {
  user: AppUser | null;
  view: View;
  hydrated: boolean;
  /** Initial tab on the auth screen: "login" or "register". */
  authInitialTab: "login" | "register";
  /** Unread status-change notifications for the logged-in user. */
  notifications: StatusUpdate[];
  setUser: (u: AppUser | null) => void;
  setView: (v: View) => void;
  setAuthInitialTab: (t: "login" | "register") => void;
  setNotifications: (n: StatusUpdate[]) => void;
  markNotificationsSeen: () => void;
  hydrate: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
  logout: () => Promise<void>;
  /** Called by the axios 401 interceptor when a data endpoint rejects the
   *  session. Clears the stale user and sends the user back to sign-in so
   *  they are never left stuck on a page with a broken (unauthorized) view. */
  handleSessionExpired: () => void;
}

// Pick the first view a user should land on after sign-in (admins moderate; everyone else sees the wall).
function defaultViewForUser(user: AppUser | null): View {
  if (!user) return "landing";
  if (user.role === "admin") return "admin-moderation";
  return "wall";
}

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state: nobody signed in, on the landing page, not yet hydrated.
  user: null,
  view: "landing",
  hydrated: false,
  authInitialTab: "login",
  notifications: [],
  // Simple setters that update a single piece of state.
  setUser: (u) => set({ user: u }),
  setView: (v) => set({ view: v }),
  setAuthInitialTab: (t) => set({ authInitialTab: t }),
  setNotifications: (n) => set({ notifications: n }),
  markNotificationsSeen: () => set({ notifications: [] }),
  // hydrate is called once on page load: it asks the backend who the current user is.
  hydrate: async () => {
    // If we have a token in localStorage from a previous login, we are
    // effectively "logged in" even before /api/auth/me responds — this avoids
    // a flash of the landing page for returning users.
    const hasToken = !!getStoredToken();
    try {
      const res = await api.get<{ user: AppUser | null }>("/api/auth/me");
      const user = res.data?.user ?? null;
      const currentView = get().view;
      // If the store is still on its initial "landing" view, route to a sensible default.
      const nextView =
        currentView === "landing" ? defaultViewForUser(user) : currentView;
      set({ user, hydrated: true, view: nextView });
      if (!user) setStoredToken(null); // token was stale — drop it
      else void get().fetchNotifications(); // fire-and-forget
    } catch {
      setStoredToken(null);
      set({ user: null, hydrated: true });
    }
    void hasToken; // referenced for clarity; state already set above
  },
  fetchNotifications: async () => {
    const user = get().user;
    // Skip if signed out — there's nothing to fetch.
    if (!user) return; // nothing to fetch
    try {
      const res = await api.get<{ updates: StatusUpdate[]; count: number }>(
        "/api/appreciations/updates",
      );
      set({ notifications: res.data.updates ?? [] });
    } catch {
      /* ignore — notifications are non-critical */
    }
  },
  // Sign the user out: drop the local token, tell the backend, and reset the store.
  logout: async () => {
    setStoredToken(null);
    try {
      await api.post("/api/auth/logout");
    } catch {
      /* ignore — frontend state still resets */
    }
    set({
      user: null,
      view: "landing",
      authInitialTab: "login",
      notifications: [],
    });
  },
  // Called by the axios interceptor when a data endpoint returns 401.
  handleSessionExpired: () => {
    // Only act if we currently believe the user is logged in — otherwise the
    // view is already where it should be and we don't want to clobber it.
    if (get().user) {
      setStoredToken(null);
      set({
        user: null,
        view: "auth",
        authInitialTab: "login",
        hydrated: true,
        notifications: [],
      });
    }
  },
}));
