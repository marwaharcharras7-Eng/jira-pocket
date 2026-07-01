import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Loader2, Check, AlertCircle, ExternalLink } from "lucide-react";
import { TicketCard } from "@/components/TicketCard";
import { api } from "@/lib/api";
import type { JiraIssue } from "@/lib/jira";

export default function RewriterPage() {
  const [tickets, setTickets] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<JiraIssue | null>(null);
  const [result, setResult] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pushing, setPushing] = useState(false);
  const [pushSuccess, setPushSuccess] = useState(false);

  useEffect(() => {
    api.getProblemTickets()
      .then((d) => setTickets([...(d.vague ?? []), ...(d.misclassified ?? [])].slice(0, 30)))
      .catch(() => setTickets([])).finally(() => setLoading(false));
  }, []);

  async function handleRewrite(t: JiraIssue) {
    setSelected(t); setResult(null); setError(null); setPushSuccess(false); setAiLoading(true);
    try {
      const r = await api.rewriteTicket({ key: t.key, summary: t.fields.summary, description: t.fields.description });
      if (r.error) setError(r.error);
      setResult(r.result);
    } catch (e) { setError(e instanceof Error ? e.message : "AI failed"); }
    finally { setAiLoading(false); }
  }

  async function handleApprovePush() {
    if (!selected || !result) return;
    setPushing(true); setError(null);
    try {
      const r = await api.approveAndPush({
        key: selected.key,
        summary: result.newTitle,
        description: result.newDescription,
        labels: result.suggestedLabels,
        acceptanceCriteria: result.acceptanceCriteria,
      });
      if (r.error) setError(r.error); else setPushSuccess(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Push failed"); }
    finally { setPushing(false); }
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">AI Tools</p>
        <h1 className="text-3xl font-bold tracking-tight mt-1 flex items-center gap-2"><Sparkles className="size-7 text-primary" /> AI Rewriter</h1>
        <p className="text-sm text-muted-foreground mt-2">Select a problem ticket to rewrite it with AI, then push back to Jira.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Problem Tickets</h3>
          {loading ? (
            <div className="space-y-2 animate-pulse">{[...Array(4)].map((_,i) => <div key={i} className="h-24 bg-card rounded-lg border border-border" />)}</div>
          ) : tickets.length === 0 ? (
            <div className="text-sm text-muted-foreground py-8 text-center">No problem tickets found.</div>
          ) : tickets.map((t) => (
            <button key={t.id} onClick={() => handleRewrite(t)} className={`w-full text-left transition-all ${selected?.id === t.id ? "ring-2 ring-primary rounded-lg" : ""}`}>
              <TicketCard issue={t} compact />
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">AI Suggestion</h3>
          {!selected && <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Select a ticket on the left to rewrite it.</div>}
          {aiLoading && (
            <div className="rounded-xl border border-border bg-card p-8 flex items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-primary" /> AI is rewriting…
            </div>
          )}
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle className="size-4 shrink-0 mt-0.5" /> {error}
            </div>
          )}
          {result && !aiLoading && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">New Title</div>
                  <div className="text-sm font-medium">{result.newTitle}</div>
                </div>
                {result.newDescription && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">New Description</div>
                    <div className="text-sm text-muted-foreground whitespace-pre-wrap">{result.newDescription}</div>
                  </div>
                )}
                {result.acceptanceCriteria?.length > 0 && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Acceptance Criteria</div>
                    <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                      {result.acceptanceCriteria.map((ac: string, i: number) => <li key={i}>{ac}</li>)}
                    </ul>
                  </div>
                )}
                {result.suggestedLabels?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {result.suggestedLabels.map((l: string, i: number) => <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{l}</span>)}
                  </div>
                )}
                {result.reasoning && <div className="text-xs text-muted-foreground italic border-t border-border pt-2">{result.reasoning}</div>}
              </div>
              {pushSuccess ? (
                <div className="flex items-center gap-2 text-success text-sm p-3 rounded-lg bg-success/10 border border-success/30">
                  <Check className="size-4" /> Updated in Jira!
                  <a href={`https://bpmproject.atlassian.net/browse/${selected?.key}`} target="_blank" rel="noopener noreferrer" className="ml-auto flex items-center gap-1 text-primary hover:underline">
                    View <ExternalLink className="size-3" />
                  </a>
                </div>
              ) : (
                <button onClick={handleApprovePush} disabled={pushing}
                  className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
                  {pushing && <Loader2 className="size-4 animate-spin" />}
                  {pushing ? "Pushing to Jira…" : "Approve & Push to Jira"}
                </button>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
