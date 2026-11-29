"use client";

import { useEffect, useState } from "react";
import { Check, X, Flag, Loader2, ShieldAlert, EyeOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { api, apiErrorMessage } from "@/lib/api";
import {
  CATEGORY_LABELS,
  type Category,
  STATUS,
  type Status,
  type PublicUser,
} from "@/lib/constants";
import { recipientLabel } from "@/lib/serializers";
import { formatDate, formatDateTime } from "@/lib/format";
import { StatusBadge } from "./status-badge";
import { cn } from "@/lib/utils";

// One row in the admin moderation table: the appreciation's full content + moderation metadata.
interface AdminItem {
  id: string;
  message: string;
  category: string;
  isAnonymous: boolean;
  status: string;
  createdAt: string;
  moderatedAt?: string | null;
  moderationReason?: string | null;
  sender: PublicUser | null;
  recipient: PublicUser;
  moderatedBy?: { id: string; fullName: string } | null;
}

// The five status tabs the admin can switch between.
type Tab = "pending" | "flagged" | "approved" | "rejected" | "all";
const TABS: { value: Tab; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "flagged", label: "Flagged" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

// Returns the moderation actions the admin is allowed to take on an item given its current status.
function availableActions(status: string): Array<"approve" | "reject" | "flag"> {
  const s = status as Status;
  if (s === STATUS.PENDING) return ["approve", "reject", "flag"];
  if (s === STATUS.FLAGGED) return ["approve", "reject"];
  return [];
}

// Admin moderation queue: tabs by status, a table of appreciations, and Approve/Reject/Flag actions (with a reason dialog for reject/flag).
export function AdminModerationView() {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("pending");
  const [items, setItems] = useState<AdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // The row whose message is currently expanded to show the full text.
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // State for the reject/flag reason dialog.
  const [reasonDialog, setReasonDialog] = useState<{
    action: "reject" | "flag";
    item: AdminItem;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Fetch the appreciations for a given status tab.
  const fetchList = async (t: Tab) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ appreciations: AdminItem[] }>(
        "/api/admin/appreciations",
        { params: { status: t } },
      );
      setItems(res.data.appreciations ?? []);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not load moderations."));
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Refetch the list whenever the admin switches the status tab.
  useEffect(() => {
    fetchList(tab);
  }, [tab]);

  // Apply an approve/reject/flag action: PATCH the moderation endpoint, show a toast, and remove the row from the list.
  const doAction = async (
    id: string,
    action: "approve" | "reject" | "flag",
    reason?: string,
  ) => {
    setSubmitting(true);
    try {
      await api.patch(`/api/admin/appreciations/${id}/moderate`, {
        action,
        reason: reason || undefined,
      });
      toast({
        title:
          action === "approve"
            ? "Approved"
            : action === "reject"
              ? "Rejected"
              : "Flagged",
        description:
          action === "approve"
            ? "The appreciation is now on the public wall."
            : action === "reject"
              ? "Appreciation rejected. The sender will see the reason in My Appreciations."
              : "Appreciation flagged for further review.",
      });
      // Optimistically remove from pending/flagged list if no longer matches tab.
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== id);
        return next;
      });
    } catch (e) {
      const msg = apiErrorMessage(e, "Action failed.");
      toast({ title: "Action failed", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
      setReasonDialog(null);
      setReason("");
    }
  };

  // Currently shown items (we only fetch the active tab, so this is just the same array).
  const counts = items; // not pre-fetching other tabs to keep it simple

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShieldAlert className="size-7 text-amber-600 dark:text-amber-400" />
            Moderation
          </h1>
          <p className="text-muted-foreground mt-1">
            Review appreciations before they appear on the public wall.
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="grid w-full sm:w-auto grid-cols-5 sm:inline-flex h-11">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="size-6 animate-spin mb-3" />
            Loading…
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : counts.length === 0 ? (
          <Card className="p-10 text-center">
            <ShieldAlert className="size-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-lg font-semibold">Nothing here</h3>
            <p className="text-sm text-muted-foreground mt-1">
              No appreciations with status <span className="font-medium">{tab}</span>.
            </p>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[180px]">Sender</TableHead>
                  <TableHead className="min-w-[180px]">Recipient</TableHead>
                  <TableHead className="min-w-[140px]">Category</TableHead>
                  <TableHead className="min-w-[260px]">Message</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-[140px]">Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {counts.map((item) => {
                  const actions = availableActions(item.status);
                  const isExpanded = expandedId === item.id;
                  return (
                    <TableRow key={item.id} className="align-top">
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="font-medium">
                            {item.sender ? item.sender.fullName : "(removed)"}
                          </span>
                          {item.isAnonymous && (
                            <Badge
                              variant="outline"
                              className="w-fit bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600"
                            >
                              <EyeOff className="size-3" />
                              anonymous to public
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{item.recipient.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          {recipientLabel(item.recipient)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
                        >
                          {CATEGORY_LABELS[item.category as Category] ?? item.category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div
                          className={cn(
                            "text-sm",
                            !isExpanded && "line-clamp-2",
                          )}
                        >
                          {item.message}
                        </div>
                        {item.message.length > 120 && (
                          <button
                            onClick={() =>
                              setExpandedId(isExpanded ? null : item.id)
                            }
                            className="text-xs text-amber-700 dark:text-amber-400 mt-1 hover:underline"
                          >
                            {isExpanded ? "Show less" : "Show more"}
                          </button>
                        )}
                        {(item.moderatedBy || item.moderationReason) && (
                          <div className="mt-2 text-xs text-muted-foreground border-t pt-2">
                            {item.moderatedBy && (
                              <div>
                                Moderated by{" "}
                                <span className="font-medium text-foreground">
                                  {item.moderatedBy.fullName}
                                </span>
                                {item.moderatedAt ? ` on ${formatDate(item.moderatedAt)}` : ""}
                              </div>
                            )}
                            {item.moderationReason && (
                              <div className="italic text-rose-600 dark:text-rose-400">
                                Reason: {item.moderationReason}
                              </div>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{formatDate(item.createdAt)}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDateTime(item.createdAt).split(", ")[1]}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {actions.length === 0 ? (
                          <span className="text-xs text-muted-foreground italic">
                            no actions
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 justify-end">
                            {actions.includes("approve") && (
                              <Button
                                size="sm"
                                className="h-8 bg-emerald-600 text-white hover:bg-emerald-700"
                                onClick={() => doAction(item.id, "approve")}
                                disabled={submitting}
                              >
                                <Check className="size-3.5" />
                                Approve
                              </Button>
                            )}
                            {actions.includes("reject") && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10"
                                onClick={() =>
                                  setReasonDialog({ action: "reject", item })
                                }
                                disabled={submitting}
                              >
                                <X className="size-3.5" />
                                Reject
                              </Button>
                            )}
                            {actions.includes("flag") && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-500/40 dark:text-orange-300 dark:hover:bg-orange-500/10"
                                onClick={() =>
                                  setReasonDialog({ action: "flag", item })
                                }
                                disabled={submitting}
                              >
                                <Flag className="size-3.5" />
                                Flag
                              </Button>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Reason dialog */}
      <Dialog
        open={!!reasonDialog}
        onOpenChange={(o) => {
          if (!o) {
            setReasonDialog(null);
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reasonDialog?.action === "reject" ? (
                <>
                  <X className="size-5 text-rose-600" />
                  Reject appreciation
                </>
              ) : (
                <>
                  <Flag className="size-5 text-orange-600" />
                  Flag appreciation
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {reasonDialog?.action === "reject"
                ? "Provide a reason. The sender will see it in their My Appreciations page."
                : "Provide a reason for flagging this appreciation. It will be visible to other admins."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reason">Reason</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                reasonDialog?.action === "reject"
                  ? "e.g. Message contains language that violates the campus code of conduct."
                  : "e.g. Needs follow-up with sender before approval."
              }
              className="min-h-28"
            />
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setReasonDialog(null);
                setReason("");
              }}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              className={
                reasonDialog?.action === "reject"
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "bg-orange-500 text-white hover:bg-orange-600"
              }
              disabled={submitting}
              onClick={() => {
                if (!reasonDialog) return;
                doAction(reasonDialog.item.id, reasonDialog.action, reason.trim());
              }}
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {reasonDialog?.action === "reject" ? "Reject" : "Flag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
