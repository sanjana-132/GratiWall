"use client";

import { Sparkles, LogOut, Menu, X, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppStore, type View } from "@/lib/store";
import { RoleBadge } from "./status-badge";
import { ThemeToggle } from "./theme-toggle";
import { NotificationsBell } from "./notifications-bell";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

// One entry in the top navigation: which view it switches to and what the button label says.
interface NavLink {
  view: View;
  label: string;
}

// Nav links shown to non-admin signed-in users (students/faculty/staff).
const NON_ADMIN_LINKS: NavLink[] = [
  { view: "wall", label: "Public Wall" },
  { view: "submit", label: "Submit" },
  { view: "mine", label: "My Appreciations" },
];

// Nav links shown to admins (they moderate instead of submitting).
const ADMIN_LINKS: NavLink[] = [
  { view: "admin-moderation", label: "Moderation" },
  { view: "admin-analytics", label: "Analytics" },
  { view: "admin-users", label: "Users" },
  { view: "wall", label: "Public Wall" },
];

// Logged-out users can still reach the public wall (kiosk display).
const LOGGED_OUT_LINKS: NavLink[] = [{ view: "wall", label: "Public Wall" }];

// The sticky top navigation bar: logo, primary nav links (role-aware), notifications bell, theme toggle, and the user/account menu.
export function Nav() {
  const user = useAppStore((s) => s.user);
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const setAuthInitialTab = useAppStore((s) => s.setAuthInitialTab);
  const logout = useAppStore((s) => s.logout);
  const [open, setOpen] = useState(false);

  // Pick the right link list based on whether the user is an admin, a normal user, or logged out.
  const links = user?.role === "admin" ? ADMIN_LINKS : user ? NON_ADMIN_LINKS : LOGGED_OUT_LINKS;
  // Send the user home: logged-in users go to the wall, logged-out users go to the landing page.
  const goHome = () => setView(user ? "wall" : "landing");
  // Open the account view from the user menu (and close the mobile drawer).
  const goAccount = () => {
    setView("account");
    setOpen(false);
  };

  // The desktop row of nav buttons (highlighted when its view is active).
  const NavButtons = (
    <nav className="flex items-center gap-1" aria-label="Primary">
      {links.map((l) => (
        <Button
          key={l.view}
          variant={view === l.view ? "secondary" : "ghost"}
          size="sm"
          onClick={() => {
            setView(l.view);
            setOpen(false);
          }}
          className={cn(
            "h-9 px-3",
            view === l.view && "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30",
          )}
        >
          {l.label}
        </Button>
      ))}
    </nav>
  );

  // The right-hand auth area: an avatar dropdown for signed-in users, or Sign-in / Create-account buttons for logged-out users (desktop layout).
  const AuthRight = user ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-accent transition-colors min-h-11"
          aria-label="Open user menu"
        >
          <Avatar className="size-8">
            <AvatarFallback className="bg-amber-100 text-amber-800 text-xs dark:bg-amber-500/20 dark:text-amber-300">
              {initials(user.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden sm:block text-left leading-tight">
            <div className="text-sm font-medium truncate max-w-[160px]">
              {user.fullName}
            </div>
            <div className="text-xs text-muted-foreground">{user.role}</div>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span className="font-medium">{user.fullName}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {user.role === "student"
              ? [user.program, user.yearOfStudy, user.section].filter(Boolean).join(" · ")
              : [user.department, user.designation].filter(Boolean).join(" · ")}
          </span>
          <div className="pt-1">
            <RoleBadge role={user.role} />
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={goAccount}>
          <UserIcon className="size-4" />
          My account
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => logout()}
          className="text-rose-700 dark:text-rose-400 focus:text-rose-700 dark:focus:text-rose-400"
        >
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="sm"
        className="h-9"
        onClick={() => {
          setAuthInitialTab("login");
          setView("auth");
          setOpen(false);
        }}
      >
        Sign in
      </Button>
      <Button
        size="sm"
        className="h-9 bg-amber-500 text-white hover:bg-amber-600"
        onClick={() => {
          setAuthInitialTab("register");
          setView("auth");
          setOpen(false);
        }}
      >
        Create account
      </Button>
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <button
            onClick={goHome}
            className="flex items-center gap-2.5 shrink-0 min-h-11"
            aria-label="GratiWall home"
          >
            <div className="flex size-9 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm">
              <Sparkles className="size-5" />
            </div>
            <div className="text-left leading-tight">
              <div className="text-lg font-semibold tracking-tight">
                GratiWall
              </div>
              <div className="hidden sm:block text-[11px] text-muted-foreground -mt-0.5">
                Woxsen University
              </div>
            </div>
          </button>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-2">{NavButtons}</div>

          {/* Desktop right */}
          <div className="hidden md:flex items-center gap-2">
            <NotificationsBell />
            <ThemeToggle />
            {AuthRight}
          </div>

          {/* Mobile right (auth actions only) */}
          <div className="flex md:hidden items-center gap-1.5">
            <NotificationsBell />
            <ThemeToggle />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex items-center"
                    aria-label="Open user menu"
                  >
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-amber-100 text-amber-800 text-xs dark:bg-amber-500/20 dark:text-amber-300">
                        {initials(user.fullName)}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="flex flex-col gap-1">
                    <span className="font-medium">{user.fullName}</span>
                    <RoleBadge role={user.role} />
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={goAccount}>
                    <UserIcon className="size-4" />
                    My account
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="text-rose-700 dark:text-rose-400 focus:text-rose-700 dark:focus:text-rose-400"
                  >
                    <LogOut className="size-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9"
                  onClick={() => {
                    setAuthInitialTab("login");
                    setView("auth");
                  }}
                >
                  Sign in
                </Button>
                <Button
                  size="sm"
                  className="h-9 bg-amber-500 text-white hover:bg-amber-600"
                  onClick={() => {
                    setAuthInitialTab("register");
                    setView("auth");
                  }}
                >
                  Join
                </Button>
              </>
            )}
            {user && (
              <button
                onClick={() => setOpen((o) => !o)}
                className="size-11 flex items-center justify-center rounded-md hover:bg-accent"
                aria-label="Toggle menu"
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile nav drawer */}
        {user && open && (
          <div className="md:hidden pb-3">
            <nav className="flex flex-col gap-1" aria-label="Primary mobile">
              {links.map((l) => (
                <Button
                  key={l.view}
                  variant={view === l.view ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => {
                    setView(l.view);
                    setOpen(false);
                  }}
                  className={cn(
                    "justify-start h-11 px-3",
                    view === l.view && "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30",
                  )}
                >
                  {l.label}
                </Button>
              ))}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
