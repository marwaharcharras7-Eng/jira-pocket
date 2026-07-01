import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BrainCircuit, Check, Loader2, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { getIssueUrl } from "@/lib/jira";
import type { JiraIssue } from "@/lib/jira";

type RowState = "idle" | "pushing" | "done" | "error";

export default function SuggestionsPage() {
  const { isManager } = useAuth();
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rowState, setRowState] = useState<Record<string, RowState>>({});
  const [rowError, setRowError] = useState<Record<string, string>>({});

  useEffect(() => {
    api.getSuggestions().then((r: any) => { setIssues(r.issues ?? []); setError(r.error ?? null); })
      .catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  async function approve(issue: JiraIssue) {
    if (!isManager) return;
    setRowState((s) => ({ ...s, [issue.key]: "pushing" }));
    setRowError((s) => ({ ...s, [issue.key]: "" }));
    try {
      await api.approveSuggestion({ key: issue.key, assigneeId: issue.fields.assignee?.accountId, priority: issue.fields.priority?.name });
      setRowState((s) => ({ ...s, [issue.key]: "done" }));
    } catch (e: any) {
      setRowState((s) => ({ ...s, [issue.key]: "error" }));
      setRowError((s) => ({ ...s, [issue.key]: e.message }));
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">AI Tools</p>
        <h1 className="text-3xl font-bold tracking-tight mt-1 flex items-center gap-2"><BrainCircuit className="size-7 text-primary" /> AI Suggestions</h1>
        <p className="text-sm text-muted-foreground mt-2">Unassigned high-priority tickets the AI suggests you should assign. Approve to push to Jira.</p>
      </header>

      {error && <div className="text-xs text-warning bg-warning/10 border border-warning/20 rounded-lg px-3 py-2">{error}</div>}

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(4)].map((_,i) => <div key={i} className="h-28 bg-card rounded-xl border border-border" />)}</div>
      ) : issues.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <BrainCircuit className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">No suggestions right now</div>
          <div className="text-sm text-muted-foreground mt-1">All high-priority tickets are assigned.</div>
        </div>
      ) : (
        <div className="space-y-3">
          {issues.map((issue, idx) => {
            const state = rowState[issue.key] ?? "idle";
            return (
              <motion.div key={issue.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                className={`rounded-xl border bg-card p-5 flex items-start gap-4 ${state === "done" ? "border-success/30" : "border-border"}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono font-semibold text-primary">{issue.key}</span>
                    <span className="text-[10px] text-muted-foreground">{issue.fields.issuetype.name}</span>
                    {issue.fields.priority && <span className="text-[10px] px-1.5 py-0.5 rounded bg-warning/10 text-warning border border-warning/20">{issue.fields.priority.name}</span>}
                  </div>
                  <div className="text-sm font-medium line-clamp-2">{issue.fields.summary}</div>
                  {rowError[issue.key] && <div className="text-xs text-destructive mt-2">{rowError[issue.key]}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href={getIssueUrl(issue.key)} target="_blank" rel="noopener noreferrer"
                    className="h-8 w-8 rounded-lg border border-border bg-card hover:bg-accent flex items-center justify-center">
                    <ExternalLink className="size-4 text-muted-foreground" />
                  </a>
                  {state === "done" ? (
                    <div className="flex items-center gap-2 h-8 px-3 rounded-lg bg-success/10 text-success text-xs font-medium border border-success/30">
                      <Check className="size-3" /> Done
                    </div>
                  ) : (
                    <button onClick={() => approve(issue)} disabled={state === "pushing"}
                      className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-2">
                      {state === "pushing" && <Loader2 className="size-3 animate-spin" />}
                      Approve
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
