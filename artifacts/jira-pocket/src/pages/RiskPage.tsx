import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { TicketCard } from "@/components/TicketCard";
import { api } from "@/lib/api";
import { daysSince } from "@/lib/backlog";
import type { JiraIssue } from "@/lib/jira";

export default function RiskPage() {
  const [stale, setStale] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [explanation, setExplanation] = useState<{ key: string; text: string } | null>(null);
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  useEffect(() => {
    api.getProblemTickets().then((d) => setStale(d.stale ?? [])).catch(() => setStale([])).finally(() => setLoading(false));
  }, []);

  async function explain(t: JiraIssue) {
    setAiLoading(t.key); setExplanation(null);
    try {
      const r = await api.explainBlocker({ key: t.key, summary: t.fields.summary, description: t.fields.description, daysStuck: daysSince(t.fields.updated) });
      if (r.content) setExplanation({ key: t.key, text: r.content });
    } finally { setAiLoading(null); }
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Predictive</p>
        <h1 className="text-3xl font-bold tracking-tight mt-1 flex items-center gap-2"><AlertTriangle className="size-7 text-warning" /> Risk Radar</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Tickets stuck "In Progress" likely to slip. Click <span className="text-primary">Why stuck?</span> to ask AI for root-cause analysis.</p>
      </header>

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(4)].map((_,i) => <div key={i} className="h-32 bg-card rounded-xl border border-border" />)}</div>
      ) : stale.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <AlertTriangle className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">No at-risk tickets</div>
          <div className="text-sm text-muted-foreground mt-1">Great job keeping things moving!</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {stale.map((t, idx) => {
            const days = Math.round(daysSince(t.fields.updated));
            const isSelected = explanation?.key === t.key;
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                className="rounded-xl border border-warning/30 bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0"><TicketCard issue={t} compact /></div>
                  <div className="shrink-0 text-right">
                    <span className="text-2xl font-bold text-warning">{days}</span>
                    <div className="text-[10px] text-muted-foreground">days stuck</div>
                  </div>
                </div>
                <button onClick={() => explain(t)} disabled={aiLoading === t.key}
                  className="flex items-center gap-2 text-xs text-primary hover:underline disabled:opacity-50">
                  {aiLoading === t.key ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                  {aiLoading === t.key ? "Analyzing…" : "Why stuck?"}
                </button>
                {isSelected && explanation && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                    className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-muted-foreground whitespace-pre-wrap">
                    {explanation.text}
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
