"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
  Legend,
} from "recharts";
import { Award, BarChart3, Loader2, PieChart as PieIcon, TrendingUp, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { api, apiErrorMessage } from "@/lib/api";
import { CATEGORY_LABELS, type Category, type Role } from "@/lib/constants";
import { RoleBadge } from "./status-badge";

// Shape of the /api/admin/analytics response: aggregate counts and breakdowns used to draw the charts.
interface AnalyticsResponse {
  totalApproved: number;
  perDepartmentOrProgram: { label: string; count: number }[];
  perCategory: { category: string; count: number }[];
  topRecipients: { recipientId: string; fullName: string; role: string; count: number }[];
  overTime: { date: string; count: number }[];
}

// Color palette for the per-category pie chart slices.
const PIE_COLORS = [
  "#f59e0b", // amber-500
  "#10b981", // emerald-500
  "#f97316", // orange-500
  "#84cc16", // lime-500
];

// Admin analytics dashboard: top-level stat cards plus four charts (by department/program, by category, top recipients, approvals over time) and a leaderboard.
export function AdminAnalyticsView() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  // On mount, fetch the analytics summary from the admin endpoint.
  useEffect(() => {
    let cancelled = false;
    api
      .get<AnalyticsResponse>("/api/admin/analytics")
      .then((r) => {
        if (cancelled) return;
        setData(r.data);
        setState("ok");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(apiErrorMessage(e, "Could not load analytics."));
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="size-7 text-amber-600 dark:text-amber-400" />
          Analytics
        </h1>
        <p className="text-muted-foreground mt-1">
          Insights into approved appreciations across the Woxsen community.
        </p>
      </div>

      {state === "loading" && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="size-6 animate-spin mb-3" />
          Loading analytics…
        </div>
      )}

      {state === "error" && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {state === "ok" && data && (
        <>
          {data.totalApproved === 0 ? (
            <Card className="p-10 text-center">
              <div className="mx-auto size-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-4 dark:bg-amber-500/15 dark:text-amber-300">
                <Award className="size-7" />
              </div>
              <h3 className="text-xl font-semibold">No approved appreciations yet</h3>
              <p className="text-muted-foreground mt-2 max-w-md mx-auto">
                Approve some appreciations from the moderation queue to see charts and insights here.
              </p>
            </Card>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Stat row */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  icon={<Award className="size-5" />}
                  label="Total approved"
                  value={data.totalApproved}
                  accent="amber"
                />
                <StatCard
                  icon={<BarChart3 className="size-5" />}
                  label="Departments / Programs"
                  value={data.perDepartmentOrProgram.length}
                  accent="emerald"
                />
                <StatCard
                  icon={<PieIcon className="size-5" />}
                  label="Categories used"
                  value={data.perCategory.length}
                  accent="orange"
                />
                <StatCard
                  icon={<Trophy className="size-5" />}
                  label="Top recipient score"
                  value={data.topRecipients[0]?.count ?? 0}
                  accent="amber"
                  suffix={data.topRecipients[0]?.fullName ? `· ${data.topRecipients[0].fullName}` : ""}
                />
              </div>

              {/* Charts grid */}
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Per department / program */}
                <Card>
                  <CardHeader>
                    <CardTitle>By department / program</CardTitle>
                    <CardDescription>
                      Approved appreciations grouped by the recipient&rsquo;s department (faculty/staff) or program (student).
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {data.perDepartmentOrProgram.length === 0 ? (
                      <Empty />
                    ) : (
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart
                          data={data.perDepartmentOrProgram}
                          margin={{ top: 10, right: 12, bottom: 60, left: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11 }}
                            interval={0}
                            angle={-25}
                            textAnchor="end"
                            height={70}
                          />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                              background: "var(--popover)",
                              color: "var(--popover-foreground)",
                            }}
                          />
                          <Bar dataKey="count" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                {/* Per category */}
                <Card>
                  <CardHeader>
                    <CardTitle>By category</CardTitle>
                    <CardDescription>How the Woxsen community uses GratiWall.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {data.perCategory.length === 0 ? (
                      <Empty />
                    ) : (
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie
                            data={data.perCategory.map((c) => ({
                              name: CATEGORY_LABELS[c.category as Category] ?? c.category,
                              value: c.count,
                            }))}
                            dataKey="value"
                            nameKey="name"
                            outerRadius={100}
                            innerRadius={50}
                            paddingAngle={2}
                          >
                            {data.perCategory.map((_, i) => (
                              <Cell
                                key={i}
                                fill={PIE_COLORS[i % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                              background: "var(--popover)",
                              color: "var(--popover-foreground)",
                            }}
                          />
                          <Legend
                            verticalAlign="bottom"
                            wrapperStyle={{ fontSize: 12 }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                {/* Top recipients */}
                <Card>
                  <CardHeader>
                    <CardTitle>Top recipients</CardTitle>
                    <CardDescription>
                      People with the most approved appreciations.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {data.topRecipients.length === 0 ? (
                      <Empty />
                    ) : (
                      <ResponsiveContainer width="100%" height={320}>
                        <BarChart
                          data={data.topRecipients}
                          layout="vertical"
                          margin={{ top: 4, right: 20, bottom: 4, left: 8 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                          <YAxis
                            type="category"
                            dataKey="fullName"
                            tick={{ fontSize: 11 }}
                            width={120}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                              background: "var(--popover)",
                              color: "var(--popover-foreground)",
                            }}
                            formatter={(v: any) => [`${v} appreciations`, "Count"]}
                          />
                          <Bar dataKey="count" fill="#10b981" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                {/* Over time */}
                <Card>
                  <CardHeader>
                    <CardTitle>Approved over time</CardTitle>
                    <CardDescription>
                      Approvals grouped by day.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {data.overTime.length === 0 ? (
                      <Empty />
                    ) : (
                      <ResponsiveContainer width="100%" height={320}>
                        <AreaChart
                          data={data.overTime}
                          margin={{ top: 10, right: 12, bottom: 0, left: 0 }}
                        >
                          <defs>
                            <linearGradient id="amberGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11 }}
                            tickFormatter={(d: string) => d.slice(5)}
                          />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                              background: "var(--popover)",
                              color: "var(--popover-foreground)",
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="count"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            fill="url(#amberGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Top recipients table for detail */}
              {data.topRecipients.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Trophy className="size-5 text-amber-500" />
                      Top recipients leaderboard
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {data.topRecipients.slice(0, 10).map((r, i) => (
                        <div
                          key={r.recipientId}
                          className="flex items-center justify-between gap-2 rounded-lg border p-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={
                                "size-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 " +
                                (i === 0
                                  ? "bg-amber-500 text-white"
                                  : i === 1
                                    ? "bg-amber-200 text-amber-900"
                                    : i === 2
                                      ? "bg-orange-300 text-orange-900"
                                      : "bg-muted text-muted-foreground")
                              }
                            >
                              {i + 1}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium truncate">{r.fullName}</div>
                              <RoleBadge role={r.role as Role} />
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
                          >
                            {r.count}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// One of the four KPI cards at the top: an icon, a big number, and a short label (with an optional suffix line).
function StatCard({
  icon,
  label,
  value,
  accent,
  suffix,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: "amber" | "emerald" | "orange";
  suffix?: string;
}) {
  const cls = {
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    orange: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  }[accent];
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <div className={"size-10 rounded-full flex items-center justify-center " + cls}>
          {icon}
        </div>
        <div>
          <div className="text-2xl font-bold leading-none">{value}</div>
          <div className="text-xs text-muted-foreground mt-1">{label}</div>
        </div>
      </div>
      {suffix && (
        <div className="text-xs text-muted-foreground mt-3 truncate">{suffix}</div>
      )}
    </Card>
  );
}

// Placeholder shown inside a chart card when there's no data for that specific chart yet.
function Empty() {
  return (
    <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">
      <TrendingUp className="size-5 mr-2 opacity-50" />
      No data yet.
    </div>
  );
}
