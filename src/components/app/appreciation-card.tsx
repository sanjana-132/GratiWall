"use client";

import { Quote } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  CATEGORY_LABELS,
  type PublicUser,
} from "@/lib/constants";
import { recipientLabel } from "@/lib/serializers";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

// Shared shape used across views for one appreciation record (sender may be null when sent anonymously; status fields are optional since the public wall doesn't include them).
export interface AppreciationLike {
  id: string;
  message: string;
  category: string;
  isAnonymous: boolean;
  status?: string;
  createdAt: string;
  moderatedAt?: string | null;
  moderationReason?: string | null;
  sender: PublicUser | null;
  recipient: PublicUser;
  moderatedBy?: { id: string; fullName: string } | null;
}

// Small avatar + name + role chip used for the To/From lines inside an appreciation card.
function UserChip({
  user,
  label,
  anonymousLabel = "Anonymous",
}: {
  user: PublicUser | null;
  label: string;
  anonymousLabel?: string;
}) {
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Avatar className="size-7">
          <AvatarFallback className="bg-slate-200 text-slate-700 text-xs dark:bg-slate-700 dark:text-slate-200">
            ?
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {label}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-sm truncate">{anonymousLabel}</span>
            <Badge
              variant="outline"
              className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600"
            >
              hidden
            </Badge>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 min-w-0">
      <Avatar className="size-7 shrink-0">
        <AvatarFallback className="bg-amber-100 text-amber-800 text-xs dark:bg-amber-500/20 dark:text-amber-300">
          {initials(user.fullName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="font-medium text-sm truncate">{user.fullName}</div>
        <div className="text-xs text-muted-foreground truncate">
          {recipientLabel(user)}
        </div>
      </div>
    </div>
  );
}

// The shared appreciation card used by My Appreciations and other views: shows the category badge, the message, the To/From people, and optionally the status + moderation info.
export function AppreciationCard({
  item,
  variant = "default",
  showStatus = false,
  showModeration = false,
  spotlight = false,
  className,
}: {
  item: AppreciationLike;
  variant?: "default" | "compact" | "spotlight";
  showStatus?: boolean;
  showModeration?: boolean;
  spotlight?: boolean;
  className?: string;
}) {
  const categoryLabel = CATEGORY_LABELS[item.category as keyof typeof CATEGORY_LABELS] ?? item.category;
  const isSpotlight = spotlight || variant === "spotlight";

  return (
    <Card
      className={cn(
        "relative overflow-hidden",
        isSpotlight && "border-amber-300/60 shadow-amber-200/40 dark:border-amber-500/40",
        className,
      )}
    >
      {/* amber accent strip */}
      <div
        className={cn(
          "absolute top-0 left-0 h-full w-1.5",
          isSpotlight ? "bg-amber-500" : "bg-amber-400/80",
        )}
        aria-hidden
      />
      <div className={cn("px-6", isSpotlight ? "py-8" : "py-5", "pl-7")}>
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
          >
            {categoryLabel}
          </Badge>
          {showStatus && item.status && <StatusBadge status={item.status} />}
        </div>

        <div className="flex gap-2 mb-4">
          <Quote
            className={cn(
              "shrink-0 text-amber-500",
              isSpotlight ? "size-8" : "size-5",
            )}
            aria-hidden
          />
          <p
            className={cn(
              "text-foreground leading-relaxed",
              isSpotlight ? "text-2xl md:text-3xl font-medium" : "text-base",
            )}
          >
            {item.message}
          </p>
        </div>

        <div
          className={cn(
            "flex flex-col gap-3",
            isSpotlight ? "sm:flex-row sm:items-center sm:justify-between" : "sm:flex-row sm:items-center sm:justify-between",
          )}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <UserChip
              user={item.recipient}
              label="To"
            />
            <UserChip
              user={item.sender}
              label="From"
              anonymousLabel="Anonymous"
            />
          </div>
          <div className="text-xs text-muted-foreground shrink-0">
            {formatDate(item.createdAt)}
          </div>
        </div>

        {showModeration && item.moderatedBy && (
          <div className="mt-4 pt-3 border-t text-xs text-muted-foreground">
            Moderated by <span className="font-medium text-foreground">{item.moderatedBy.fullName}</span>
            {item.moderatedAt ? ` on ${formatDate(item.moderatedAt)}` : ""}
            {item.moderationReason ? (
              <div className="mt-1 italic text-rose-600 dark:text-rose-400">
                Reason: {item.moderationReason}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  );
}
