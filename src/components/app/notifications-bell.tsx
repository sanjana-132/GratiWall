"use client";

import { Bell, Check, X, Heart, MessageCircleWarning } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAppStore, type StatusUpdate } from "@/lib/store";
import { api } from "@/lib/api";
import { formatDate, formatRelative } from "@/lib/format";

/**
 * Bell icon in the nav that shows an unread count badge when the logged-in
 * user has sent appreciations whose status changed (approved / rejected /
 * flagged by an admin) since they last visited "My Appreciations".
 *
 * Clicking the bell opens a dropdown listing the recent status changes with
 * a "Go to My Appreciations" CTA that marks them seen.
 *
 * Polling: the store's fetchNotifications is invoked every 30s by the app
 * shell (page.tsx) while the user is signed in.
 */
export function NotificationsBell() {
  const user = useAppStore((s) => s.user);
  const notifications = useAppStore((s) => s.notifications);
  const setView = useAppStore((s) => s.setView);
  const markNotificationsSeen = useAppStore((s) => s.markNotificationsSeen);

  const count = notifications.length;
  // Whether the dropdown is currently open.
  const [open, setOpen] = useState(false);

  if (!user || user.role === "admin") {
    // Admins moderate; they don't send appreciations, so they have no
    // status-change notifications for their own submissions.
    return null;
  }

  // Open the "My Appreciations" page from the dropdown's CTA.
  const viewMine = () => {
    setView("mine");
    setOpen(false);
  };

  // Mark all current notifications as seen locally and on the server, then close the dropdown.
  const dismissAll = async () => {
    markNotificationsSeen();
    try {
      await api.post("/api/appreciations/seen");
    } catch {
      /* ignore — best-effort */
    }
    setOpen(false);
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Notifications${count > 0 ? ` (${count} unread)` : ""}`}
          className="relative size-9 flex items-center justify-center rounded-md hover:bg-accent transition-colors"
        >
          <Bell className="size-4" />
          {count > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-background">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 sm:w-96 p-0">
        <div className="flex items-center justify-between px-3 py-2.5 border-b">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold text-sm">
              Status updates
            </span>
            {count > 0 && (
              <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                {count} new
              </Badge>
            )}
          </div>
          {count > 0 && (
            <button
              onClick={dismissAll}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              aria-label="Mark all as read"
            >
              <Check className="size-3" />
              Mark all read
            </button>
          )}
        </div>

        {count === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            <Bell className="size-7 mx-auto mb-2 opacity-40" />
            No new updates.
            <div className="text-xs mt-1">
              When an admin approves or rejects your appreciation, you&rsquo;ll see it here.
            </div>
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto py-1">
            {notifications.slice(0, 20).map((n) => (
              <NotificationRow key={n.id} n={n} onClick={viewMine} />
            ))}
          </div>
        )}

        {count > 0 && (
          <div className="border-t">
            <button
              onClick={viewMine}
              className="w-full text-center text-sm font-medium py-2.5 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10"
            >
              Go to My Appreciations →
            </button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// One row inside the notifications dropdown: shows the new status, the recipient, a snippet of the message, the reason (if rejected), and when it happened.
function NotificationRow({
  n,
  onClick,
}: {
  n: StatusUpdate;
  onClick: () => void;
}) {
  // Pick the icon + text color based on the new status (approved = green heart, rejected/flagged = orange/red warning).
  const tone =
    n.status === "approved"
      ? "text-emerald-700 dark:text-emerald-400"
      : n.status === "rejected"
        ? "text-rose-700 dark:text-rose-400"
        : "text-orange-700 dark:text-orange-400";
  const Icon = n.status === "approved" ? Heart : MessageCircleWarning;
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left px-3 py-2.5 hover:bg-accent flex gap-3 items-start border-b last:border-b-0"
    >
      <div
        className={cn(
          "mt-0.5 size-7 shrink-0 rounded-full flex items-center justify-center",
          n.status === "approved"
            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            : n.status === "rejected"
              ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
              : "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
        )}
      >
        <Icon className="size-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm">
          <span className={cn("font-semibold", tone)}>{n.statusLabel}</span>
          <span className="text-muted-foreground"> · your appreciation</span>
        </div>
        <div className="text-xs text-muted-foreground truncate">
          to {n.recipient.fullName} · {n.categoryLabel}
        </div>
        <div className="text-xs text-foreground/80 truncate mt-0.5 italic">
          “{n.message}”
        </div>
        {n.moderationReason && n.status !== "approved" && (
          <div className="text-xs text-rose-600 dark:text-rose-400 mt-1 truncate">
            Reason: {n.moderationReason}
          </div>
        )}
        {n.moderatedAt && (
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {formatRelative(n.moderatedAt)} · {formatDate(n.moderatedAt)}
          </div>
        )}
      </div>
    </button>
  );
}
