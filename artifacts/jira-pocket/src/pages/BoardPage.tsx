import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Filter } from "lucide-react";
import { TicketCard } from "@/components/TicketCard";
import { api } from "@/lib/api";
import type { JiraIssue } from "@/lib/jira";
import { useAuth } from "@/lib/auth";

const SKELETON_COLUMNS = ["Open", "Scheduled", "In Progress", "In Review", "Closed"];

function getBoardColumn(statusName: string, statusCategoryKey: string) {
  const normalized = statusName.trim().toLowerCase();
  if (statusCategoryKey === "new" || /^(open|to do|todo|à faire|a faire|ouvert|ouverte)$/.test(normalized))
    return { key: statusName, name: statusName, order: 0, dotClass: "bg-muted-foreground" };
  if (/scheduled|planifi|programm/i.test(normalized))
    return { key: statusName, name: statusName, order: 1, dotClass: "bg-primary" };
  if (statusCategoryKey === "done" || /closed|done|termin|clôtur/i.test(normalized))
    return { key: statusName, name: statusName, order: 4, dotClass: "bg-success" };
  if (/review|pending review|en revue|validation|vérification/i.test(normalized))
    return { key: statusName, name: statusName, order: 3, dotClass: "bg-accent-foreground" };
  if (statusCategoryKey === "indeterminate" || /progress|cours|traitement/i.test(normalized))
    return { key: statusName, name: statusName, order: 2, dotClass: "bg-warning" };
  return { key: statusName, name: statusName, order: statusCategoryKey === "done" ? 4 : 2, dotClass: "bg-primary" };
}

export default function BoardPage() {
  const { isManager } = useAuth();
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [machine, setMachine] = useState("all");
  const [priority, setPriority] = useState("all");
  const [type, setType] = useState("all");
  const [assignee, setAssignee] = useState("all");

  useEffect(() => {
    api.getIssues().then((r) => { setIssues(r.issues); setError(r.error ?? null); })
      .catch((e) => { setIssues([]); setError(e.message); }).finally(() => setLoading(false));
  }, []);

  const machineOptions = useMemo(() => {
    const set = new Set<string>();
    issues.forEach((i) => { const m = i.fields.summary.match(/M0?\d{1,2}/i)?.[0]?.toUpperCase().replace(/^M(\d)$/, "M0$1"); if (m) set.add(m); });
    return ["all", ...Array.from(set).sort()];
  }, [issues]);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    issues.forEach((i) => set.add(i.fields.issuetype.name));
    return ["all", ...Array.from(set).sort()];
  }, [issues]);

  const assigneeOptions = useMemo(() => {
    const set = new Set<string>();
    issues.forEach((i) => { if (i.fields.assignee) set.add(i.fields.assignee.displayName); });
    return ["all", ...Array.from(set).sort()];
  }, [issues]);

  const filtered = useMemo(() => issues.filter((i) => {
    if (filter && !i.fields.summary.toLowerCase().includes(filter.toLowerCase()) && !i.key.toLowerCase().includes(filter.toLowerCase())) return false;
    if (priority !== "all" && (i.fields.priority?.name ?? "—") !== priority) return false;
    if (type !== "all" && i.fields.issuetype.name !== type) return false;
    if (assignee !== "all" && (i.fields.assignee?.displayName ?? "Unassigned") !== assignee) return false;
    if (machine !== "all") { const m = i.fields.summary.match(/M0?\d{1,2}/i)?.[0]?.toUpperCase().replace(/^M(\d)$/, "M0$1"); if (m !== machine) return false; }
    return true;
  }), [issues, filter, machine, priority, type, assignee]);

  const columns = useMemo(() => {
    const map = new Map<string, { col: ReturnType<typeof getBoardColumn>; issues: JiraIssue[] }>();
    filtered.forEach((i) => {
      const col = getBoardColumn(i.fields.status.name, i.fields.status.statusCategory.key);
      if (!map.has(col.key)) map.set(col.key, { col, issues: [] });
      map.get(col.key)!.issues.push(i);
    });
    return Array.from(map.values()).sort((a, b) => a.col.order - b.col.order);
  }, [filtered]);

  const selectClass = "h-8 px-2 rounded-lg border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40";

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden">
      <div className="flex-none p-4 sm:p-5 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-muted-foreground"><Filter className="size-3.5" /></div>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search tickets…"
            className="h-8 px-3 rounded-lg border border-border bg-card text-xs focus:outline-none focus:ring-1 focus:ring-primary/40 w-40" />
          {isManager && (
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={selectClass}>
              {assigneeOptions.map((a) => <option key={a}>{a}</option>)}
            </select>
          )}
          <select value={machine} onChange={(e) => setMachine(e.target.value)} className={selectClass}>
            {machineOptions.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className={selectClass}>
            {["all","High","Medium","Low"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} className={selectClass}>
            {typeOptions.map((t) => <option key={t}>{t}</option>)}
          </select>
          <span className="text-xs text-muted-foreground ml-auto">{filtered.length} tickets</span>
        </div>
      </div>

      {error && <div className="px-4 py-2 text-xs text-warning bg-warning/10 border-b border-warning/20">{error}</div>}

      <div className="flex-1 overflow-x-auto">
        <div className="flex gap-0 h-full min-w-max">
          {loading ? SKELETON_COLUMNS.map((c) => (
            <div key={c} className="flex flex-col border-r border-border bg-sidebar/30 w-[280px]">
              <div className="p-3 border-b border-border">
                <div className="h-4 w-20 bg-muted/30 rounded animate-pulse" />
              </div>
              <div className="p-3 space-y-2 flex-1">
                {[1,2,3].map((i) => <div key={i} className="h-28 bg-card/50 rounded-lg border border-border animate-pulse" />)}
              </div>
            </div>
          )) : columns.map(({ col, issues: colIssues }) => (
            <div key={col.key} className="flex flex-col border-r border-border bg-sidebar/30 w-[280px]">
              <div className="p-3 border-b border-border flex items-center gap-2">
                <span className={`size-2 rounded-full shrink-0 ${col.dotClass}`} />
                <span className="text-xs font-semibold text-foreground truncate">{col.name}</span>
                <span className="ml-auto text-[10px] text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded-full">{colIssues.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {colIssues.map((issue, idx) => (
                  <motion.div key={issue.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
                    <TicketCard issue={issue} compact />
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
