import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Copy } from "lucide-react";
import { TicketCard } from "@/components/TicketCard";
import { api } from "@/lib/api";

export default function DuplicatesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDuplicates().then(setData).catch(() => setData({ groups: [] })).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Hygiene</p>
        <h1 className="text-3xl font-bold tracking-tight mt-1">Duplicate Detective</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">AI-normalized titles grouped — decide which one to keep and link the rest as duplicates in Jira.</p>
      </header>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(3)].map((_,i) => <div key={i} className="h-40 bg-card rounded-xl border border-border" />)}
        </div>
      ) : (data?.groups ?? []).length > 0 ? (
        <div className="space-y-5">
          {data.groups.map((group: any, idx: number) => (
            <motion.div key={group.signature ?? idx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
              className="rounded-xl border border-warning/30 bg-card p-5">
              <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-border">
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-warning mb-1">
                    <Copy className="size-3.5" /> {group.issues?.length} duplicate tickets
                  </div>
                  <h2 className="text-base font-semibold">{group.issues?.[0]?.fields.summary}</h2>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(group.issues ?? []).map((issue: any) => <TicketCard key={issue.id} issue={issue} compact />)}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Copy className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">No duplicates found</div>
          <div className="text-sm text-muted-foreground mt-1">Your backlog looks clean!</div>
        </div>
      )}
    </div>
  );
}
