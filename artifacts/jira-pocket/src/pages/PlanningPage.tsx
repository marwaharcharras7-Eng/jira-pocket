import { useEffect, useState } from "react";
import { CalendarClock, Plus, Play, Power, PowerOff, Trash2, Wrench, Repeat, X, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

type PreventivePlan = { id: string; title: string; description: string | null; machineId: string; active: boolean; lastRunAt: string | null; nextRunAt: string | null; periodDays: number; createdAt: string };

export default function PlanningPage() {
  const [plans, setPlans] = useState<PreventivePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [form, setForm] = useState({ title: "", machineId: "", description: "", periodDays: 30, startAt: new Date().toISOString().split("T")[0] });

  async function reload() { try { const r = await api.listPreventivePlans(); setPlans(Array.isArray(r) ? r : []); } catch {} }

  useEffect(() => { reload().finally(() => setLoading(false)); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createPreventivePlan({ ...form, startAt: new Date(form.startAt).toISOString() });
      setOpen(false);
      setForm({ title: "", machineId: "", description: "", periodDays: 30, startAt: new Date().toISOString().split("T")[0] });
      await reload();
      toast.success("Plan created");
    } catch (e: any) { toast.error(e.message); }
  }

  async function handleDelete(id: string) {
    try { await api.deletePreventivePlan(id); await reload(); toast.success("Plan deleted"); }
    catch (e: any) { toast.error(e.message); }
  }

  async function handleToggle(plan: PreventivePlan) {
    try { await api.togglePreventivePlan(plan.id, !plan.active); await reload(); }
    catch (e: any) { toast.error(e.message); }
  }

  async function handleRunNow() {
    setRunning(true);
    try { const r = await api.runPreventivePlansNow(); toast.success(`Ran ${r.count ?? 0} plan(s)`); await reload(); }
    catch (e: any) { toast.error(e.message); }
    finally { setRunning(false); }
  }

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Maintenance</p>
          <h1 className="text-3xl font-bold tracking-tight mt-1 flex items-center gap-2"><CalendarClock className="size-7 text-primary" /> Preventive Planning</h1>
          <p className="text-sm text-muted-foreground mt-2">Schedule recurring Jira tickets for preventive maintenance tasks.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button onClick={handleRunNow} disabled={running}
            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-accent text-sm flex items-center gap-2 disabled:opacity-50">
            {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Run Now
          </button>
          <button onClick={() => setOpen(true)} className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-sm flex items-center gap-2 hover:opacity-90">
            <Plus className="size-4" /> New Plan
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">New Preventive Plan</h2>
              <button onClick={() => setOpen(false)}><X className="size-4 text-muted-foreground" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Title</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. M01 Lubrication Check"
                  className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Machine ID</label>
                <input value={form.machineId} onChange={(e) => setForm({ ...form, machineId: e.target.value })} required placeholder="e.g. M01"
                  className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Description (optional)</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} placeholder="e.g. Oil change and filter inspection"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Interval (days)</label>
                  <input type="number" min={1} max={365} value={form.periodDays} onChange={(e) => setForm({ ...form, periodDays: parseInt(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Start Date</label>
                  <input type="date" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} required
                    className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
              </div>
              <button type="submit" className="w-full h-10 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">Create Plan</button>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(3)].map((_,i) => <div key={i} className="h-24 bg-card rounded-xl border border-border" />)}</div>
      ) : plans.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <CalendarClock className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">No plans yet</div>
          <div className="text-sm text-muted-foreground mt-1">Create your first preventive maintenance plan.</div>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => (
            <div key={plan.id} className="rounded-xl border border-border bg-card p-5 flex items-start gap-4">
              <div className={`size-10 rounded-lg flex items-center justify-center shrink-0 ${plan.active ? "bg-primary/10" : "bg-muted/30"}`}>
                <Wrench className={`size-5 ${plan.active ? "text-primary" : "text-muted-foreground"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{plan.title}</span>
                  <span className="text-xs text-muted-foreground font-mono">{plan.machineId}</span>
                  {plan.active ? <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-success/10 text-success border border-success/20">Active</span>
                    : <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">Inactive</span>}
                </div>
                {plan.description && <div className="text-sm text-muted-foreground mt-1 line-clamp-2">{plan.description}</div>}
                <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Repeat className="size-3" /> Every {plan.periodDays}d</span>
                  {plan.nextRunAt && <span>Next: {new Date(plan.nextRunAt).toLocaleDateString()}</span>}
                  {plan.lastRunAt && <span>Last: {new Date(plan.lastRunAt).toLocaleDateString()}</span>}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => handleToggle(plan)} className="size-8 rounded-lg border border-border bg-card hover:bg-accent flex items-center justify-center transition-all">
                  {plan.active ? <PowerOff className="size-4 text-muted-foreground" /> : <Power className="size-4 text-success" />}
                </button>
                <button onClick={() => handleDelete(plan.id)} className="size-8 rounded-lg border border-border bg-card hover:bg-destructive/10 hover:border-destructive/40 flex items-center justify-center transition-all">
                  <Trash2 className="size-4 text-muted-foreground" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
