import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Copy, Layers, Repeat, Sparkles, TrendingUp, RefreshCw } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { ScoreRing } from "@/components/ScoreRing";
import { api } from "@/lib/api";

const REFRESH_INTERVAL_MS = 60_000;

const STATUS_COLORS: Record<string, string> = {
  Open: "oklch(0.68 0.18 220)", Scheduled: "oklch(0.72 0.14 280)", "In Progress": "oklch(0.78 0.16 75)",
  "In Review": "oklch(0.74 0.16 200)", Closed: "oklch(0.72 0.18 155)",
};

function StatCard({ icon: Icon, label, value, sub, color = "text-primary" }: any) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card p-5 flex items-start gap-4">
      <div className={`size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0`}>
        <Icon className={`size-5 ${color}`} />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-bold tracking-tight">{value}</div>
        <div className="text-sm font-medium text-foreground">{label}</div>
        {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
      </div>
    </motion.div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      const d = await api.getDashboard();
      setData(d);
      setLastUpdated(new Date());
    } catch (e: any) {
      setData({ error: e.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => loadData(true), REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadData]);

  if (loading) return (
    <div className="p-8 max-w-7xl mx-auto animate-pulse space-y-6">
      <div className="h-8 w-64 bg-muted/40 rounded" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[1,2,3].map((i) => <div key={i} className="h-40 bg-card rounded-xl border border-border" />)}
      </div>
    </div>
  );

  if (data?.error && !data?.totalIssues) return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-destructive text-sm">{data.error}</div>
    </div>
  );

  const healthScore = typeof data?.health === "object" && data?.health !== null ? (data.health.score ?? 0) : (data?.health ?? 0);
  const statusData = Object.entries(data?.statusBreakdown ?? {}).map(([name, value]) => ({ name, value }));
  const machineData = (data?.machineStats ?? []).slice(0, 8);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Overview</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 flex items-center gap-2">
            <Sparkles className="size-6 sm:size-7 text-primary" />
            Backlog Dashboard
          </h1>
          {data?.error && <div className="mt-2 text-xs text-warning bg-warning/10 border border-warning/20 rounded-lg px-3 py-2">{data.error}</div>}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <button onClick={() => loadData(true)} disabled={refreshing}
            className="h-8 px-3 rounded-lg border border-border bg-card hover:bg-accent text-xs flex items-center gap-1.5 disabled:opacity-50 transition-all">
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Syncing…" : "Sync Jira"}
          </button>
          {lastUpdated && (
            <span className="text-[10px] text-muted-foreground">
              Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      </header>

      {healthScore != null && (
        <div className="rounded-xl border border-border bg-card p-6 flex flex-col sm:flex-row items-center gap-6">
          <ScoreRing score={healthScore} size={120} label="Health" />
          <div>
            <h2 className="text-lg font-semibold">Backlog Health Score</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">Composite score based on ticket quality, staleness, duplicates, and recurring issues.</p>
            <div className="flex flex-wrap gap-3 mt-3 text-xs">
              <span className="px-2 py-1 rounded-md bg-muted text-muted-foreground">{data.totalIssues ?? 0} total tickets</span>
              <span className="px-2 py-1 rounded-md bg-warning/10 text-warning">{data.duplicateGroups ?? 0} duplicate groups</span>
              <span className="px-2 py-1 rounded-md bg-destructive/10 text-destructive">{data.recurringCount ?? 0} recurring problems</span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Layers} label="Total Tickets" value={data?.totalIssues ?? 0} />
        <StatCard icon={Copy} label="Duplicate Groups" value={data?.duplicateGroups ?? 0} color="text-warning" />
        <StatCard icon={Repeat} label="Recurring Problems" value={data?.recurringCount ?? 0} sub={`${data?.recurringTotalTickets ?? 0} tickets`} color="text-destructive" />
        <StatCard icon={TrendingUp} label="Assignees" value={data?.assignees?.length ?? 0} color="text-success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {statusData.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold mb-4">Status Breakdown</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                  {statusData.map((entry: any, i: number) => (
                    <Cell key={i} fill={STATUS_COLORS[entry.name] ?? `oklch(0.65 0.15 ${200 + i * 40})`} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: "8px", fontSize: "12px", color: "var(--color-foreground)" }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-2 mt-2">
              {statusData.map((e: any, i: number) => (
                <div key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <div className="size-2 rounded-full" style={{ background: STATUS_COLORS[e.name] ?? `oklch(0.65 0.15 ${200 + i * 40})` }} />
                  {e.name} ({e.value})
                </div>
              ))}
            </div>
          </div>
        )}
        {machineData.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold mb-4">Top Machines by Open Tickets</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={machineData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} />
                <YAxis tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: "8px", fontSize: "12px", color: "var(--color-foreground)" }} />
                <Bar dataKey="open" fill="oklch(0.68 0.20 255)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {(data?.assignees ?? []).length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold mb-4">Workload by Assignee</h3>
          <div className="space-y-2.5">
            {data.assignees.map((a: any, i: number) => (
              <div key={i} className="flex items-center gap-3">
                <div className="text-xs text-muted-foreground w-28 truncate shrink-0">{a.name}</div>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((a.total / (data.assignees[0]?.total || 1)) * 100)}%` }} />
                </div>
                <div className="text-xs font-mono text-muted-foreground w-6 text-right">{a.total}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
