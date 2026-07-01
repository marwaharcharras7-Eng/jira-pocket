import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, TrendingUp, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";

export default function TeamPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard().then(setData).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const assignees = data?.assignees ?? [];
  const max = assignees.reduce((m: number, a: any) => Math.max(m, a.total), 1);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Team</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 flex items-center gap-2">
          <Users className="size-6 sm:size-7 text-primary" /> Workload & Performance
        </h1>
        <p className="text-sm text-muted-foreground mt-2">Per-technician workload pulled from Jira.</p>
      </header>

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(4)].map((_,i) => <div key={i} className="h-24 bg-card rounded-xl border border-border" />)}</div>
      ) : assignees.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Users className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">No team data</div>
          <div className="text-sm text-muted-foreground mt-1">Make sure your Jira project has assignees.</div>
        </div>
      ) : (
        <div className="space-y-3">
          {assignees.map((a: any, idx: number) => {
            const pct = Math.round((a.total / max) * 100);
            const heavy = pct > 70;
            return (
              <motion.div key={a.accountId ?? a.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-3 mb-3">
                  {a.avatar ? (
                    <img src={a.avatar} alt={a.name} className="size-8 rounded-full ring-1 ring-border" />
                  ) : (
                    <div className="size-8 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground text-xs font-bold">
                      {(a.name ?? "?").slice(0,2).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{a.name}</div>
                    <div className="text-xs text-muted-foreground">{a.total} total tickets</div>
                  </div>
                  {heavy && <AlertTriangle className="size-4 text-warning shrink-0" title="Heavy load" />}
                  <span className="text-xs font-mono text-muted-foreground">{pct}%</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
                    className={`h-full rounded-full ${heavy ? "bg-warning" : "bg-primary"}`} />
                </div>
                <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
                  {a.todo != null && <span>To Do: <span className="text-foreground font-medium">{a.todo}</span></span>}
                  {a.inProgress != null && <span>In Progress: <span className="text-warning font-medium">{a.inProgress}</span></span>}
                  {a.done != null && <span>Done: <span className="text-success font-medium">{a.done}</span></span>}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {data?.assignees && (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">Summary</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="text-2xl font-bold">{assignees.length}</div>
              <div className="text-xs text-muted-foreground">Technicians</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="text-2xl font-bold">{assignees.reduce((s: number, a: any) => s + a.total, 0)}</div>
              <div className="text-xs text-muted-foreground">Total Tickets</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="text-2xl font-bold">{assignees.length > 0 ? Math.round(assignees.reduce((s: number, a: any) => s + a.total, 0) / assignees.length) : 0}</div>
              <div className="text-xs text-muted-foreground">Avg per Technician</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
