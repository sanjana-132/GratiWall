"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Loader2, Quote, Heart, Search, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type PublicUser,
} from "@/lib/constants";
import { recipientLabel } from "@/lib/serializers";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { api, apiErrorMessage } from "@/lib/api";

// Shape of the /api/appreciations/wall response: the approved appreciations + total count.
interface WallResponse {
  appreciations: WallItem[];
  total: number;
}

// One approved appreciation on the public wall (sender may be null when sent anonymously).
interface WallItem {
  id: string;
  message: string;
  category: string;
  isAnonymous: boolean;
  createdAt: string;
  sender: PublicUser | null;
  recipient: PublicUser;
}

// Auto-refresh the wall every 12s so newly approved appreciations appear automatically.
const REFRESH_MS = 12_000;
// Rotate the spotlight card every 6s.
const SPOTLIGHT_MS = 6_000;

// The full-screen public wall: shows approved appreciations in a rotating spotlight + a searchable, category-filterable grid.
export function WallView() {
  const [items, setItems] = useState<WallItem[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  // Index into `filtered` that the spotlight card is currently showing.
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  // Timestamp of the last successful fetch (shown in the header as "Live · refreshed …").
  const [lastFetchAt, setLastFetchAt] = useState<Date | null>(null);
  // Ref to the latest items so the loader can detect when a NEW appreciation
  // arrives and reset the spotlight to it (most-recent-first).
  const itemsRef = useRef<WallItem[]>([]);

  // Search + category filter (client-side; the wall fetches up to 200 approved
  // appreciations, so filtering in-memory is plenty fast).
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");

  // Compute the filtered list (search + category) in memory; the wall only returns up to 200 items.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryFilter !== "all" && it.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [
        it.message,
        it.recipient?.fullName,
        it.recipient ? recipientLabel(it.recipient) : "",
        it.sender?.fullName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, search, categoryFilter]);

  // Initial load + auto-refresh.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get<WallResponse>("/api/appreciations/wall");
        if (cancelled) return;
        const fresh = res.data.appreciations ?? [];
        // Safety: the backend already returns newest-first (createdAt DESC),
        // but we re-sort here so the wall ALWAYS shows the most recent first
        // even if the API order ever changes.
        fresh.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setItems(fresh);
        setTotal(res.data.total ?? 0);
        setLastFetchAt(new Date());
        setState("ok");
        // When a NEW appreciation arrives (newest id changed), reset the
        // spotlight to the very latest one so the most-recent appreciation is
        // always featured first, then continues rotating. Otherwise keep the
        // current rotation, clamped to the new length.
        setSpotlightIdx((prev) => {
          const newestId = fresh[0]?.id;
          const prevNewestId = itemsRef.current[0]?.id;
          if (newestId && newestId !== prevNewestId) return 0;
          return Math.min(prev, Math.max(1, fresh.length - 1));
        });
        itemsRef.current = fresh;
      } catch (e) {
        if (cancelled) return;
        setError(apiErrorMessage(e, "Could not load the wall."));
        setState("error");
      }
    };
    void load();
    const id = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Rotate spotlight. When the user is actively filtering (search or category),
  // we pause rotation so they can read the matching results without the
  // spotlight jumping around.
  const isFiltering = search.trim() !== "" || categoryFilter !== "all";
  useEffect(() => {
    if (isFiltering) return; // pause rotation while filtering
    if (filtered.length <= 1) return;
    const id = setInterval(() => {
      setSpotlightIdx((i) => (i + 1) % filtered.length);
    }, SPOTLIGHT_MS);
    return () => clearInterval(id);
  }, [filtered.length, isFiltering]);

  // Spotlight uses `% filtered.length` so the index is always safe even when
  // the filter shrinks the list — no separate clamp effect needed.
  const spotlight = useMemo(
    () => (filtered.length ? filtered[spotlightIdx % filtered.length] : null),
    [filtered, spotlightIdx],
  );
  // The grid below the spotlight shows the (filtered) appreciations in
  // newest-first order. When NOT filtering, the most-recent is always the
  // top-left card. When filtering, the spotlight is pinned to the first
  // matching result for easy reading.
  const grid = filtered;

  const filtersActive = isFiltering;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 mb-2">
            <div className="size-9 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="size-5" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              The GratiWall
            </h1>
          </div>
          <p className="text-muted-foreground">
            Approved appreciations from the Woxsen community.
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          {lastFetchAt && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
              Live · refreshed {formatDate(lastFetchAt.toISOString())}
            </span>
          )}
          {total > 0 && <div className="mt-1">{total} appreciations on the wall</div>}
        </div>
      </div>

      {/* Search + category filter — only show once the wall has loaded and
          has appreciations to filter. */}
      {state === "ok" && items.length > 0 && (
        <div className="mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, message, department…"
              className="h-11 pl-9 pr-9"
              aria-label="Search the wall"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 size-7 flex items-center justify-center rounded-md hover:bg-accent text-muted-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <Select
            value={categoryFilter}
            onValueChange={(v) => setCategoryFilter(v as Category | "all")}
          >
            <SelectTrigger className="h-11 w-full sm:w-56" aria-label="Filter by category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {/* Iterate over the category VALUES (not the object keys) so the
                  SelectItem value and label match what the API uses. */}
              {(Object.values(CATEGORIES) as Category[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(search || categoryFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
              }}
              className="h-11 px-4 text-sm rounded-md border hover:bg-accent text-muted-foreground whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {state === "loading" && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="size-7 animate-spin mb-3" />
          Loading the wall…
        </div>
      )}

      {state === "error" && (
        <Card className="p-6">
          <p className="text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      {state === "ok" && items.length === 0 && (
        <Card className="p-10 sm:p-14 text-center">
          <div className="mx-auto size-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-4 dark:bg-amber-500/15 dark:text-amber-300">
            <Heart className="size-7" />
          </div>
          <h3 className="text-xl font-semibold">The wall is waiting</h3>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            No appreciations have been approved yet. Once they are, they&rsquo;ll appear here in a warm, rotating display.
          </p>
        </Card>
      )}

      {/* Filters returned nothing */}
      {state === "ok" && items.length > 0 && filtered.length === 0 && (
        <Card className="p-10 sm:p-14 text-center">
          <div className="mx-auto size-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-4 dark:bg-amber-500/15 dark:text-amber-300">
            <Search className="size-7" />
          </div>
          <h3 className="text-xl font-semibold">No matches</h3>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            No appreciations match your search. Try a different name or category, or reset the filters.
          </p>
        </Card>
      )}

      {state === "ok" && items.length > 0 && filtered.length > 0 && spotlight && (
        <div className="flex flex-col gap-8">
          {/* Spotlight — rotates through approved appreciations. Pauses while
              the user is filtering (so they can read matching results), and
              resets to the most-recent one whenever a new one is approved. */}
          <SpotlightCard item={spotlight} index={spotlightIdx} total={filtered.length} />

          {/* Full list — appreciations newest-first. When NOT filtering, the
              most-recent is always at the top-left with a "Newest" badge.
              When filtering, this shows just the matches. */}
          <div>
            <h2 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wide">
              {filtersActive
                ? `${filtered.length} ${filtered.length === 1 ? "match" : "matches"} · newest first`
                : "All appreciations · newest first"}
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {grid.map((item, i) => (
                <MiniCard key={item.id} item={item} isNewest={!filtersActive && i === 0} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// The large rotating "spotlight" card at the top of the wall: the appreciation message, the To/From people, and a category badge.
function SpotlightCard({
  item,
  index,
  total,
}: {
  item: WallItem;
  index: number;
  total: number;
}) {
  // Look up the friendly category label (or fall back to the raw string).
  const categoryLabel =
    CATEGORY_LABELS[item.category as Category] ?? item.category;
  return (
    <Card className="relative overflow-hidden border-amber-300/60 bg-gradient-to-br from-amber-50 via-card to-orange-50 dark:from-amber-500/5 dark:to-orange-500/5">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-24 -right-24 size-72 rounded-full bg-amber-200/40 blur-3xl dark:bg-amber-500/10" />
        <div className="absolute -bottom-24 -left-24 size-72 rounded-full bg-orange-200/40 blur-3xl dark:bg-orange-500/10" />
      </div>
      <div className="relative p-6 sm:p-10">
        <div className="flex items-center justify-between mb-6">
          <Badge
            variant="outline"
            className="bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30"
          >
            <Sparkles className="size-3.5" />
            Spotlight
          </Badge>
          <div className="text-xs text-muted-foreground">
            {(index % total) + 1} / {total}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          >
            <div className="flex gap-4 mb-8">
              <Quote className="size-10 text-amber-500 shrink-0" aria-hidden />
              <p className="text-2xl sm:text-3xl md:text-4xl leading-snug font-medium text-foreground">
                {item.message}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
                <PersonLine label="To" user={item.recipient} accent="emerald" />
                <PersonLine
                  label="From"
                  user={item.sender}
                  anonymousLabel="Anonymous"
                  accent="amber"
                />
              </div>
              <div className="flex items-center gap-3">
                <Badge
                  variant="outline"
                  className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
                >
                  {categoryLabel}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {formatDate(item.createdAt)}
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </Card>
  );
}

// One person row inside the spotlight (To or From); shows avatar, name, and role/department.
function PersonLine({
  label,
  user,
  anonymousLabel = "Anonymous",
  accent,
}: {
  label: string;
  user: PublicUser | null;
  anonymousLabel?: string;
  accent: "amber" | "emerald";
}) {
  const avatarClass =
    accent === "emerald"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
      : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  return (
    <div className="flex items-center gap-3 min-w-0">
      <Avatar className="size-10 shrink-0">
        <AvatarFallback className={avatarClass}>
          {user ? initials(user.fullName) : "?"}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="font-semibold text-lg truncate">
          {user ? user.fullName : anonymousLabel}
        </div>
        {user && (
          <div className="text-xs text-muted-foreground truncate">
            {recipientLabel(user)}
          </div>
        )}
        {!user && (
          <div className="text-xs text-muted-foreground italic">
            Sender chose to stay anonymous
          </div>
        )}
      </div>
    </div>
  );
}

// Small wall grid card: shows the appreciation, the category badge, the To/From lines, and a "Newest" ribbon on the very first card.
function MiniCard({ item, isNewest = false }: { item: WallItem; isNewest?: boolean }) {
  // Look up the friendly category label (or fall back to the raw string).
  const categoryLabel =
    CATEGORY_LABELS[item.category as Category] ?? item.category;
  return (
    <Card className={cn(
      "relative overflow-hidden",
      isNewest && "ring-2 ring-amber-500 shadow-md",
    )}>
      <div className="absolute top-0 left-0 h-full w-1.5 bg-amber-400" aria-hidden />
      <div className="px-5 py-4 pl-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
            >
              {categoryLabel}
            </Badge>
            {isNewest && (
              <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                <Sparkles className="size-3" />
                Newest
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDate(item.createdAt)}
          </span>
        </div>
        <div className="flex gap-2 mb-3">
          <Quote className="size-4 text-amber-500 shrink-0 mt-0.5" aria-hidden />
          <p className="text-sm leading-relaxed line-clamp-4">{item.message}</p>
        </div>
        <div className="text-xs space-y-0.5">
          <div>
            <span className="text-muted-foreground">To </span>
            <span className="font-medium">{item.recipient.fullName}</span>
          </div>
          <div>
            <span className="text-muted-foreground">From </span>
            <span className="font-medium">
              {item.sender ? item.sender.fullName : "Anonymous"}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
