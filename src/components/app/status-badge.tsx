"use client";

import { Badge } from "@/components/ui/badge";
import { STATUS, STATUS_LABELS, type Status } from "@/lib/constants";
import { cn } from "@/lib/utils";

// Color classes for each appreciation status (pending / approved / rejected / flagged).
const STATUS_STYLES: Record<Status, string> = {
  [STATUS.PENDING]:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  [STATUS.APPROVED]:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  [STATUS.REJECTED]:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  [STATUS.FLAGGED]:
    "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
};

// Badge that shows the appreciation's status (pending / approved / rejected / flagged) with a color-matched style.
export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status as Status;
  const label = STATUS_LABELS[s] ?? status;
  const style = STATUS_STYLES[s] ?? "";
  return (
    <Badge variant="outline" className={cn(style, className)}>
      {label}
    </Badge>
  );
}

// Color classes for each user role (student / faculty / staff / admin).
const ROLE_STYLES: Record<string, string> = {
  student:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  faculty:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  staff:
    "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
  admin:
    "bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-500/20 dark:text-slate-200 dark:border-slate-500/40",
};

// Badge that shows the user's role with a color-matched style.
export function RoleBadge({
  role,
  className,
}: {
  role: string;
  className?: string;
}) {
  const style = ROLE_STYLES[role] ?? "";
  const label = role.charAt(0).toUpperCase() + role.slice(1);
  return (
    <Badge variant="outline" className={cn(style, className)}>
      {label}
    </Badge>
  );
}
