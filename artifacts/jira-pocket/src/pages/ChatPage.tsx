import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Send, Loader2, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type Msg = { role: "user" | "assistant"; content: string };

const MANAGER_SUGGESTIONS = [
  "Which technician has the heaviest workload right now?",
  "Which machine has the most open issues across the team?",
  "List the top 5 highest-priority tickets that are still open.",
  "What recurring problems do we see this month, grouped by machine?",
];
const TECHNICIAN_SUGGESTIONS = [
  "What are my highest-priority open tickets?",
  "Which of my tickets are In Progress for the longest?",
  "Summarize what I should work on next, with reasoning.",
];

export default function ChatPage() {
  const { isManager } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const suggestions = isManager ? MANAGER_SUGGESTIONS : TECHNICIAN_SUGGESTIONS;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || loading) return;
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    try {
      const r = await api.askBacklog(text);
      setMessages((m) => [...m, { role: "assistant", content: r.content ?? r.error ?? "No response." }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: e instanceof Error ? e.message : "Failed" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      <div className="flex-none p-5 border-b border-border">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">AI Assistant</p>
        <h1 className="text-2xl font-bold tracking-tight mt-1 flex items-center gap-2">
          <MessageSquare className="size-6 text-primary" /> Ask AI
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Ask anything about your Jira backlog.</p>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-6 py-12">
            <div className="size-14 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Sparkles className="size-7 text-primary" />
            </div>
            <div className="text-center">
              <div className="text-base font-semibold">Ask anything about your backlog</div>
              <div className="text-sm text-muted-foreground mt-1">Try one of these prompts:</div>
            </div>
            <div className="flex flex-col gap-2 w-full max-w-lg">
              {suggestions.map((s, i) => (
                <button key={i} onClick={() => send(s)}
                  className="text-left px-4 py-3 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-primary/5 transition-all text-sm text-muted-foreground hover:text-foreground">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-xl rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-card border border-border"}`}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="size-4 animate-spin" /> Thinking…
            </div>
          </div>
        )}
      </div>

      <div className="flex-none p-4 border-t border-border bg-background/80 backdrop-blur-sm">
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your backlog…"
            className="flex-1 h-10 px-4 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/50" />
          <button type="submit" disabled={loading || !input.trim()}
            className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 transition-opacity hover:opacity-90">
            <Send className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
