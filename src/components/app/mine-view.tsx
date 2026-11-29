"use client";

import { useEffect, useState } from "react";
import { Inbox, Send, Loader2, Sparkles, Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api, apiErrorMessage } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { AppreciationCard, type AppreciationLike } from "./appreciation-card";

// Shape of the /api/appreciations/mine response: appreciations I sent + appreciations I received.
interface MineResponse {
  sent: AppreciationLike[];
  received: AppreciationLike[];
}

// The three loading states used by this view.
type LoadingState = "loading" | "ok" | "error";

// Auto-refresh interval for the My Appreciations list.
const REFRESH_MS = 15_000;

// The "My Appreciations" page: shows appreciations the user has sent (with status) and received, plus a highlight banner for new status changes.
export function MineView() {
  const user = useAppStore((s) => s.user);
  const setView = useAppStore((s) => s.setView);
  const notifications = useAppStore((s) => s.notifications);
  const [data, setData] = useState<MineResponse | null>(null);
  const [state, setState] = useState<LoadingState>("loading");
  const [error, setError] = useState<string | null>(null);

  // Load my appreciations + mark notifications seen on first mount.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const r = await api.get<MineResponse>("/api/appreciations/mine");
        if (cancelled) return;
        setData(r.data);
        setState("ok");
      } catch (e) {
        if (cancelled) return;
        setError(apiErrorMessage(e, "Could not load your appreciations."));
        setState("error");
      }
    };
    void load();

    // Mark current notifications as seen on the backend (fire-and-forget).
    // We do NOT immediately re-fetch notifications — the highlight on this
    // page uses the store's current `notifications` array (captured at render
    // time below). The next 30s poll from the app shell will naturally
    // return an empty list (since lastSeenStatusAt is now up to date), and
    // the bell badge will clear at that point. This way the user actually
    // SEES the highlight on this visit instead of it vanishing instantly.
    api.post("/api/appreciations/seen").catch(() => {});

    // Auto-refresh so the user sees new statuses without manually reloading.
    const id = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Capture the notifications present at mount time so the highlight stays
  // visible for this visit even when the store later clears them.
  const [highlightIds] = useState<Set<string>>(
    () => new Set(notifications.map((n) => n.id)),
  );
  const highlightCount = highlightIds.size;

  if (!user) return null;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My appreciations</h1>
          <p className="text-muted-foreground mt-1">
            Everything you&rsquo;ve sent and received.
          </p>
        </div>
        {user.role !== "admin" && (
          <Button
            className="bg-amber-500 text-white hover:bg-amber-600 h-11"
            onClick={() => setView("submit")}
          >
            <Send className="size-4" />
            New appreciation
          </Button>
        )}
      </div>

      {state === "loading" && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="size-7 animate-spin mb-3" />
          Loading…
        </div>
      )}

      {state === "error" && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {state === "ok" && data && (
        <div className="flex flex-col gap-10">
          {/* New-updates banner — uses highlightCount (captured at mount) so it
              stays visible for this visit even after the bell clears. */}
          {highlightCount > 0 && (
            <Alert className="border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10">
              <Bell className="size-4 text-amber-600 dark:text-amber-400" />
              <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span>
                  <strong className="text-amber-900 dark:text-amber-200">
                    {highlightCount} {highlightCount === 1 ? "update" : "updates"}
                  </strong>{" "}
                  since your last visit — highlighted below.
                </span>
              </AlertDescription>
            </Alert>
          )}

          {/* Sent */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Send className="size-5 text-amber-600 dark:text-amber-400" />
              <h2 className="text-xl font-semibold">Appreciations I sent</h2>
              <span className="text-sm text-muted-foreground">
                ({data.sent.length})
              </span>
            </div>
            {data.sent.length === 0 ? (
              <EmptyState
                icon={<Send className="size-7 text-muted-foreground" />}
                title="Nothing sent yet"
                desc="Send your first appreciation and it will appear here."
                action={
                  user.role !== "admin" ? (
                    <Button
                      className="bg-amber-500 text-white hover:bg-amber-600 h-11"
                      onClick={() => setView("submit")}
                    >
                      <Send className="size-4" />
                      Send appreciation
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {data.sent.map((a) => (
                  <div
                    key={a.id}
                    className={
                      highlightIds.has(a.id)
                        ? "relative rounded-xl ring-2 ring-amber-500 ring-offset-2 ring-offset-background"
                        : undefined
                    }
                  >
                    {highlightIds.has(a.id) && (
                      <span className="absolute -top-2 -right-2 z-10 inline-flex items-center gap-1 rounded-full bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 shadow">
                        <Bell className="size-2.5" />
                        NEW STATUS
                      </span>
                    )}
                    <AppreciationCard
                      item={a}
                      showStatus
                      showModeration
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Received */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Inbox className="size-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-xl font-semibold">Appreciations I received</h2>
              <span className="text-sm text-muted-foreground">
                ({data.received.length})
              </span>
            </div>
            {data.received.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="size-7 text-muted-foreground" />}
                title="No appreciations yet"
                desc="When someone thanks you, it will show up here."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {data.received.map((a) => (
                  <AppreciationCard key={a.id} item={a} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

// Empty-state card shown when there are no sent or received appreciations yet.
function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <CardContent className="flex flex-col items-center text-center py-10 px-4">
        <div className="size-14 rounded-full bg-muted flex items-center justify-center mb-4">
          {icon}
        </div>
        <h3 className="font-semibold text-lg">{title}</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-md">{desc}</p>
        {action && <div className="mt-5">{action}</div>}
      </CardContent>
    </Card>
  );
}
