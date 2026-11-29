"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Search, UserCheck, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/lib/store";
import { api, apiErrorMessage } from "@/lib/api";
import {
  categoriesForRole,
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  type Category,
  type PublicUser,
} from "@/lib/constants";
import { recipientLabel } from "@/lib/serializers";
import { cn } from "@/lib/utils";

// Maximum allowed characters for the appreciation message.
const MAX_LEN = 2000;

// The Send-an-appreciation form: pick a category, search for a recipient, write a message, optionally send anonymously. Only shown to non-admins.
export function SubmitView() {
  const user = useAppStore((s) => s.user);
  const setView = useAppStore((s) => s.setView);
  const { toast } = useToast();

  // The categories the signed-in user is allowed to send (depends on their role).
  const allowedCategories = user ? categoriesForRole(user.role) : [];

  const [category, setCategory] = useState<Category | "">(allowedCategories[0] ?? "");
  // The currently selected recipient's user id (empty until the user clicks a row).
  const [recipientId, setRecipientId] = useState<string>("");
  // List of recipients returned by the API for the current category + search.
  const [recipients, setRecipients] = useState<PublicUser[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  // If true, the recipient and the public wall will not see the sender's name.
  const [isAnonymous, setIsAnonymous] = useState(false);
  // True while the recipients list is being fetched.
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  // Error from the recipients fetch (e.g. network failure).
  const [recipientsError, setRecipientsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // If allowed categories change (e.g. user changed) reset state sensibly.
  useEffect(() => {
    if (!category && allowedCategories.length) setCategory(allowedCategories[0]);
  }, [allowedCategories, category]);

  // Debounce the recipient search box so we don't fire a request on every keystroke.
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [search]);

  // CRITICAL: whenever category changes, CLEAR the recipient, then refetch.
  // We also refetch when the debounced search changes.
  useEffect(() => {
    if (!category) {
      setRecipients([]);
      setRecipientId("");
      return;
    }
    let cancelled = false;
    setRecipientId(""); // <— clear previous selection on category change
    setLoadingRecipients(true);
    setRecipientsError(null);
    const params: Record<string, string> = { category };
    if (debouncedSearch) params.search = debouncedSearch;
    api
      .get<{ recipients: PublicUser[] }>("/api/users/recipients", { params })
      .then((r) => {
        if (cancelled) return;
        setRecipients(r.data.recipients ?? []);
      })
      .catch((e) => {
        if (cancelled) return;
        setRecipientsError(apiErrorMessage(e, "Could not load recipients."));
        setRecipients([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRecipients(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, debouncedSearch]);

  // Submit the appreciation: validate, POST to /api/appreciations, then route to My Appreciations on success.
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!category) {
      setFormError("Please pick a category.");
      return;
    }
    if (!recipientId) {
      setFormError("Please pick a recipient.");
      return;
    }
    if (!message.trim()) {
      setFormError("Please write a message.");
      return;
    }
    if (message.length > MAX_LEN) {
      setFormError(`Message must be at most ${MAX_LEN} characters.`);
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/api/appreciations", {
        recipientId,
        message: message.trim(),
        category,
        isAnonymous,
      });
      toast({
        title: "Appreciation sent!",
        description: "It will appear on the wall once an admin approves it.",
      });
      // Reset form
      setMessage("");
      setIsAnonymous(false);
      setRecipientId("");
      setSearch("");
      setView("mine");
    } catch (err) {
      const msg = apiErrorMessage(err, "Could not send your appreciation.");
      setFormError(msg);
      toast({ title: "Could not send", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;
  // Admins aren't allowed to submit appreciations — show an explanatory message instead of the form.
  if (user.role === "admin") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10">
        <Alert>
          <Info className="size-4" />
          <AlertDescription>
            Admins can&rsquo;t submit appreciations. Switch to moderation, analytics, or users from the top nav.
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  if (allowedCategories.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10">
        <Alert>
          <Info className="size-4" />
          <AlertDescription>
            No appreciation categories are available for your role.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Look up the recipient object for the currently selected id so we can show a confirmation chip below the list.
  const selectedRecipient = recipients.find((r) => r.id === recipientId) || null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Send an appreciation</h1>
        <p className="text-muted-foreground mt-1">
          Pick a category, choose who you want to thank, and write from the heart.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New appreciation</CardTitle>
          <CardDescription>
            Your message will be reviewed by an admin before it appears on the wall.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-5">
            {/* Category */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cat-select">Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as Category)}
              >
                <SelectTrigger id="cat-select" className="h-11 w-full">
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent>
                  {allowedCategories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {category && (
                <p className="text-sm text-muted-foreground mt-1">
                  {CATEGORY_DESCRIPTIONS[category as Category]}
                </p>
              )}
            </div>

            {/* Recipient search + visible list */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rec-search">Recipient</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  id="rec-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, ID, department…"
                  className="h-11 pl-9"
                />
              </div>

              {/* Visible, scrollable, clickable list of recipients.
                  Replaces the previous closed <Select> dropdown, which hid the
                  names behind a "Pick a recipient" placeholder and was easy to
                  miss. Now the names are immediately visible. */}
              <div className="mt-1 rounded-lg border border-input bg-card overflow-hidden">
                <div className="max-h-64 overflow-y-auto p-1.5 flex flex-col gap-1">
                  {loadingRecipients && (
                    <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                      Loading recipients…
                    </div>
                  )}
                  {!loadingRecipients && recipientsError && (
                    <div className="px-3 py-4 text-sm text-rose-600 dark:text-rose-400">
                      {recipientsError}
                    </div>
                  )}
                  {!loadingRecipients && !recipientsError && recipients.length === 0 && (
                    <div className="px-3 py-6 text-sm text-muted-foreground text-center">
                      No recipients match your search.
                    </div>
                  )}
                  {!loadingRecipients && !recipientsError && recipients.map((r) => {
                    const active = r.id === recipientId;
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => setRecipientId(r.id)}
                        aria-pressed={active}
                        className={cn(
                          "group flex items-center gap-3 w-full text-left rounded-md px-3 py-2.5 transition-colors min-h-11",
                          active
                            ? "bg-amber-50 ring-1 ring-amber-500 dark:bg-amber-500/15 dark:ring-amber-500/40"
                            : "hover:bg-accent",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                            active
                              ? "border-amber-500 bg-amber-500 text-white"
                              : "border-input group-hover:border-amber-400",
                          )}
                        >
                          {active && <UserCheck className="size-3" />}
                        </span>
                        <span className="flex flex-col min-w-0">
                          <span className="font-medium truncate">{r.fullName}</span>
                          <span className="text-xs text-muted-foreground truncate">
                            {recipientLabel(r).split(" — ")[1] || r.role}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedRecipient && (
                <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400 mt-1">
                  <UserCheck className="size-4" />
                  <span>
                    Sending to <span className="font-medium">{recipientLabel(selectedRecipient)}</span>
                  </span>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                Recipient emails are never shown.
              </p>
            </div>

            {/* Message */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="msg">Message</Label>
                <Badge
                  variant="outline"
                  className={cn(
                    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
                    message.length > MAX_LEN && "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
                  )}
                >
                  {message.length} / {MAX_LEN}
                </Badge>
              </div>
              <Textarea
                id="msg"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={MAX_LEN}
                placeholder="Write something kind and specific — it will make someone's day."
                className="min-h-40 text-base"
              />
            </div>

            {/* Anonymous */}
            <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-4">
              <Switch
                id="anon"
                checked={isAnonymous}
                onCheckedChange={setIsAnonymous}
                className="data-[state=checked]:bg-amber-500"
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="anon" className="font-medium">
                  Send anonymously
                </Label>
                <p className="text-sm text-muted-foreground">
                  Your name will be hidden from the recipient and the public wall.
                  Admins can still see who sent it (for moderation only).
                </p>
              </div>
            </div>

            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-end pt-1">
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => setView("wall")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-11 bg-amber-500 text-white hover:bg-amber-600"
              >
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                {submitting ? "Sending…" : "Send appreciation"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
