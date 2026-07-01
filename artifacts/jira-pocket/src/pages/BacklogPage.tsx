import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FileWarning, ShieldAlert, Clock, Repeat, Filter } from "lucide-react";
import { TicketCard } from "@/components/TicketCard";
import { api } from "@/lib/api";
import { daysSince } from "@/lib/backlog";
import type { JiraIssue } from "@/lib/jira";

type Tab = "vague" | "misclassified" | "stale" | "recurring";

export default function BacklogPage() {
  const [data, setData] = useState<any>(null);
  const [recurring, setRecurring] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("vague");
  const [machineFilter, setMachineFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  useEffect(() => {
    Promise.all([api.getProblemTickets(), api.getRecurring()])
      .then(([p, r]) => { setData(p); setRecurring(r); })
      .catch(() => { setData({ vague: [], misclassified: [], stale: [] }); setRecurring({ problems: [] }); })
      .finally(() => setLoading(false));
  }, []);

  const counts = { vague: data?.vague?.length ?? 0, misclassified: data?.misclassified?.length ?? 0, stale: data?.stale?.length ?? 0, recurring: recurring?.problems?.length ?? 0 };

  const baseList: JiraIssue[] = useMemo(() => {
    if (!data) return [];
    if (tab === "vague") return data.vague ?? [];
    if (tab === "misclassified") return data.misclassified ?? [];
    if (tab === "stale") return data.stale ?? [];
    return [];
  }, [data, tab]);

  const machineOptions = useMemo(() => {
    const set = new Set<string>();
    baseList.forEach((i) => { const m = i.fields.summary.match(/M0?\d{1,2}/i)?.[0]?.toUpperCase().replace(/^M(\d)$/, "M0$1"); if (m) set.add(m); });
    return ["all", ...Array.from(set).sort()];
  }, [baseList]);

  const filteredList = useMemo(() => baseList.filter((i) => {
    if (priorityFilter !== "all" && (i.fields.priority?.name ?? "—") !== priorityFilter) return false;
    if (machineFilter !== "all") { const m = i.fields.summary.match(/M0?\d{1,2}/i)?.[0]?.toUpperCase().replace(/^M(\d)$/, "M0$1"); if (m !== machineFilter) return false; }
    return true;
  }), [baseList, machineFilter, priorityFilter]);

  const TABS = [
    { key: "vague", label: "Vague", icon: FileWarning, color: "text-warning" },
    { key: "misclassified", label: "Misclassified", icon: ShieldAlert, color: "text-destructive" },
    { key: "stale", label: "Stale", icon: Clock, color: "text-info" },
    { key: "recurring", label: "Recurring", icon: Repeat, color: "text-primary" },
  ] as const;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Quality</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Backlog Health</h1>
        <p className="text-sm text-muted-foreground mt-2">Problem tickets detected by AI analysis.</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ key, label, icon: Icon, color }) => (
          <button key={key} onClick={() => setTab(key as Tab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-all ${tab === key ? "border-primary/50 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>
            <Icon className={`size-4 ${color}`} />
            {label}
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === key ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
              {counts[key as Tab]}
            </span>
          </button>
        ))}
      </div>

      {tab !== "recurring" && (
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="size-3.5 text-muted-foreground" />
          <select value={machineFilter} onChange={(e) => setMachineFilter(e.target.value)}
            className="h-8 px-2 rounded-lg border border-border bg-card text-xs focus:outline-none focus:ring-1 focus:ring-primary/40">
            {machineOptions.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-8 px-2 rounded-lg border border-border bg-card text-xs focus:outline-none focus:ring-1 focus:ring-primary/40">
            {["all","High","Medium","Low"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <span className="text-xs text-muted-foreground">{filteredList.length} tickets</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
          {[...Array(6)].map((_,i) => <div key={i} className="h-36 bg-card rounded-lg border border-border" />)}
        </div>
      ) : tab === "recurring" ? (
        <div className="space-y-4">
          {(recurring?.problems ?? []).length === 0 && <div className="text-sm text-muted-foreground py-8 text-center">No recurring problems found.</div>}
          {(recurring?.problems ?? []).map((group: any, idx: number) => (
            <motion.div key={idx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
              className="rounded-xl border border-primary/30 bg-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <Repeat className="size-4 text-primary" />
                <span className="text-sm font-semibold">{group.pattern}</span>
                <span className="ml-auto text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{group.issues?.length ?? 0} tickets</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(group.issues ?? []).slice(0, 4).map((issue: JiraIssue) => <TicketCard key={issue.id} issue={issue} compact />)}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredList.length === 0 && <div className="col-span-full text-sm text-muted-foreground py-8 text-center">No tickets found.</div>}
          {filteredList.map((issue, idx) => (
            <motion.div key={issue.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
              <TicketCard issue={issue} highlight={tab === "stale" && daysSince(issue.fields.updated) > 14 ? "danger" : tab === "misclassified" ? "warning" : undefined} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
