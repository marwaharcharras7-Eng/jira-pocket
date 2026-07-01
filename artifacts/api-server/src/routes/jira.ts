import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { profilesTable, notificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { searchIssues, searchOpenIssuesWithSuggestions, fetchIssueDetail } from "../lib/jira.js";
import { updateJiraIssue, approveJiraSuggestions } from "../lib/jira-write.js";
import { callAI } from "../lib/ai.js";
import {
  computeHealth, findDuplicates, findRecurringProblems,
  groupByAssignee, groupByMachine, isMisclassified, isVague,
  daysSince, machineFromText, MIN_RECURRENCE,
} from "../lib/backlog.js";
import { resolveViewer, requireManagerRole } from "../lib/db-helpers.js";

const router = Router();
const PROJECT_KEY = "CMV";

function jqlForViewer(viewer: { role: string | null; jiraAccountId: string | null }): string {
  const base = `project = ${PROJECT_KEY}`;
  if (viewer.role === "technician" && viewer.jiraAccountId) {
    return `${base} AND assignee = "${viewer.jiraAccountId}" ORDER BY updated DESC`;
  }
  return `${base} ORDER BY updated DESC`;
}

router.get("/issues", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    return res.json({ issues, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ issues: [], viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.get("/dashboard", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    const health = computeHealth(issues);
    const duplicates = findDuplicates(issues);
    const recurring = findRecurringProblems(issues);
    const machines = groupByMachine(issues);
    const assignees = groupByAssignee(issues);
    const machineStats = Object.entries(machines).map(([name, arr]) => ({
      name, total: arr.length,
      open: arr.filter((i) => i.fields.status.statusCategory.key !== "done").length,
      done: arr.filter((i) => i.fields.status.statusCategory.key === "done").length,
      high: arr.filter((i) => i.fields.priority?.name === "High").length,
    })).sort((a, b) => a.name === "Unassigned" ? 1 : b.name === "Unassigned" ? -1 : a.name.localeCompare(b.name));
    const statusBreakdown = issues.reduce((acc, i) => { const k = i.fields.status.name; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {} as Record<string, number>);
    const typeBreakdown = issues.reduce((acc, i) => { const k = i.fields.issuetype.name; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {} as Record<string, number>);
    return res.json({ health, duplicateGroups: duplicates.length, recurringCount: recurring.length, recurringTotalTickets: recurring.reduce((a, r) => a + r.count, 0), machineStats, assignees, statusBreakdown, typeBreakdown, totalIssues: issues.length, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ health: null, duplicateGroups: 0, recurringCount: 0, recurringTotalTickets: 0, machineStats: [], assignees: [], statusBreakdown: {}, typeBreakdown: {}, totalIssues: 0, viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.get("/duplicates", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    const groups = findDuplicates(issues);
    return res.json({ groups, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ groups: [], viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.get("/recurring", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    const problems = findRecurringProblems(issues);
    return res.json({ problems, threshold: MIN_RECURRENCE, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ problems: [], threshold: MIN_RECURRENCE, viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.get("/problem-tickets", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    const vague = issues.filter((i) => isVague(i.fields.description) || i.fields.summary.trim().length < 12);
    const misclassified = issues.filter(isMisclassified);
    const stale = issues.filter((i) => i.fields.status.statusCategory.key === "indeterminate" && daysSince(i.fields.updated) > 2);
    return res.json({ vague, misclassified, stale, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ vague: [], misclassified: [], stale: [], viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.get("/suggestions", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    const issues = await searchOpenIssuesWithSuggestions();
    const suggestions = issues.filter((i) => i.fields.customfield_10371 || i.fields.customfield_10372 || i.fields.customfield_10452 || i.fields.customfield_10383 || i.fields.customfield_10453 != null || i.fields.customfield_10376 != null);
    return res.json({ issues: suggestions, error: null });
  } catch (e) {
    return res.status(403).json({ issues: [], error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/rewrite", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { key, summary, description } = req.body;
    const sys = `You are a senior maintenance engineer rewriting Jira tickets for an industrial machine maintenance team (machines M01-M07). Reply 100% in ENGLISH.\nFor each ticket, produce a clean, professional ticket with:\n- A clear, descriptive title (start with machine code if applicable, e.g. "M05 - ...")\n- A detailed description (context, observed symptoms, business impact)\n- 3-5 acceptance criteria in Given/When/Then format\n- Suggested labels (maintenance type, machine, severity)\nRespond ONLY by calling the rewrite_ticket function.`;
    const result = await callAI({
      provider: "groq",
      messages: [{ role: "system", content: sys }, { role: "user", content: `Original ticket:\nKey: ${key}\nTitle: ${summary}\nDescription: ${description ?? "(empty)"}\n\nRewrite it into a professional ticket in English.` }],
      tools: [{ type: "function", function: { name: "rewrite_ticket", description: "Return improved ticket fields", parameters: { type: "object", properties: { newTitle: { type: "string" }, newDescription: { type: "string" }, acceptanceCriteria: { type: "array", items: { type: "string" } }, suggestedLabels: { type: "array", items: { type: "string" } }, reasoning: { type: "string" } }, required: ["newTitle", "newDescription", "acceptanceCriteria", "suggestedLabels", "reasoning"], additionalProperties: false } } }],
      tool_choice: { type: "function", function: { name: "rewrite_ticket" } },
    });
    if (!result.toolCall) return res.json({ result: null, error: "AI did not return structured result" });
    return res.json({ result: result.toolCall.args, error: null });
  } catch (e) {
    return res.status(500).json({ result: null, error: e instanceof Error ? e.message : "AI call failed" });
  }
});

router.post("/classify", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { key, summary, description, currentType } = req.body;
    const sys = `You classify maintenance tickets for an industrial team. Reply in English. Types:\n- Corrective: fixing something broken/failed\n- Preventive: scheduled maintenance to prevent issues\nRespond ONLY by calling classify_ticket.`;
    const result = await callAI({
      messages: [{ role: "system", content: sys }, { role: "user", content: `Title: ${summary}\nDescription: ${description ?? ""}\nCurrent type: ${currentType}` }],
      tools: [{ type: "function", function: { name: "classify_ticket", description: "Return correct ticket type", parameters: { type: "object", properties: { suggestedType: { type: "string", enum: ["Corrective", "Preventive"] }, confidence: { type: "number", minimum: 0, maximum: 1 }, reasoning: { type: "string" }, needsReclassification: { type: "boolean" } }, required: ["suggestedType", "confidence", "reasoning", "needsReclassification"], additionalProperties: false } } }],
      tool_choice: { type: "function", function: { name: "classify_ticket" } },
    });
    if (!result.toolCall) return res.json({ result: null, error: "AI did not return result" });
    return res.json({ result: result.toolCall.args, error: null });
  } catch (e) {
    return res.status(500).json({ result: null, error: e instanceof Error ? e.message : "AI call failed" });
  }
});

router.post("/explain-blocker", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { key, summary, description, daysStuck } = req.body;
    const sys = `You analyze why a maintenance ticket is stuck "In Progress". Reply in English. Be concrete and actionable. Suggest 2-3 next steps.`;
    const result = await callAI({
      messages: [{ role: "system", content: sys }, { role: "user", content: `Ticket ${key}\nTitle: ${summary}\nDescription: ${description ?? ""}\nStuck for ${Number(daysStuck).toFixed(1)} days.` }],
    });
    return res.json({ content: result.content, error: null });
  } catch (e) {
    return res.status(500).json({ content: null, error: e instanceof Error ? e.message : "AI call failed" });
  }
});

router.post("/chat", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { question } = req.body;
    const viewer = await resolveViewer(userId);
    const issues = await searchIssues(jqlForViewer(viewer), 200);
    const compact = issues.map((i) => ({ key: i.key, title: i.fields.summary, status: i.fields.status.name, type: i.fields.issuetype.name, priority: i.fields.priority?.name ?? "—", assignee: i.fields.assignee?.displayName ?? "Unassigned", machine: machineFromText(i.fields.summary), daysSinceUpdate: daysSince(i.fields.updated).toFixed(1) }));
    const scopeNote = viewer.role === "technician"
      ? `The viewer is a TECHNICIAN named ${viewer.displayName ?? "(unknown)"}. The data below contains ONLY their own assigned tickets. Frame answers as "your tickets".`
      : `The viewer is the MAINTENANCE MANAGER. The data below contains ALL CMV tickets across the team.`;
    const sys = `You are an AI analyst for the CMV (Computer Maintenance & Vision) Jira backlog. Reply 100% in ENGLISH.\n${scopeNote}\nAnswer the user's question using ONLY the data provided.\nCite ticket keys (e.g. CMV-25) when referencing tickets.\nBe concise and use bullet points or markdown tables.\nIf the question cannot be answered from the data, say so clearly.`;
    const result = await callAI({ provider: "groq", messages: [{ role: "system", content: sys }, { role: "user", content: `Backlog data (JSON):\n${JSON.stringify(compact)}\n\nQuestion: ${question}` }] });
    return res.json({ content: result.content, viewer, error: null });
  } catch (e) {
    return res.status(500).json({ content: null, viewer: { role: null, jiraAccountId: null, displayName: null }, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/approve", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { key, summary, description, labels, acceptanceCriteria, assigneeAccountId } = req.body;
    const viewer = await resolveViewer(userId);
    if (viewer.role !== "manager") return res.status(403).json({ ok: false, error: "Only managers can approve and push to Jira" });
    await updateJiraIssue({ key, summary, description, labels, acceptanceCriteria });
    if (assigneeAccountId) {
      const assigneeProfile = await db.select({ id: profilesTable.id }).from(profilesTable).where(eq(profilesTable.jiraAccountId, assigneeAccountId)).then((r) => r[0] ?? null);
      if (assigneeProfile) {
        await db.insert(notificationsTable).values({ userId: assigneeProfile.id, type: "suggestion_approved", title: `Ticket ${key} updated`, message: `Your manager approved an AI rewrite: ${summary.slice(0, 80)}`, link: `https://bpmproject.atlassian.net/browse/${key}` });
      }
    }
    await db.insert(notificationsTable).values({ userId, type: "info", title: `Pushed ${key} to Jira`, message: `Successfully updated "${summary.slice(0, 80)}"`, link: `https://bpmproject.atlassian.net/browse/${key}` });
    return res.json({ ok: true, error: null });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "Push failed" });
  }
});

router.post("/approve-suggestion", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { key, suggestedPriority, suggestedClassification, suggestedAssignee, suggestedSlaMinutes } = req.body;
    await requireManagerRole(userId);
    const profiles = await db.select({ id: profilesTable.id, displayName: profilesTable.displayName, email: profilesTable.email, jiraEmail: profilesTable.jiraEmail, jiraAccountId: profilesTable.jiraAccountId }).from(profilesTable);
    const normalizedAssignee = (suggestedAssignee ?? "").trim().toLowerCase();
    const assigneeProfile = profiles.find((p) => {
      const candidates = [p.displayName, p.email, p.jiraEmail, p.email?.split("@")[0], p.jiraEmail?.split("@")[0]].filter(Boolean).map((v) => v!.trim().toLowerCase());
      return normalizedAssignee.length > 0 && candidates.includes(normalizedAssignee);
    });
    await approveJiraSuggestions({ key, priorityName: suggestedPriority ?? null, typeName: suggestedClassification ?? null, assigneeAccountId: assigneeProfile?.jiraAccountId ?? null, slaTargetMinutes: suggestedSlaMinutes ?? null });
    return res.json({ ok: true, error: null });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "Approval failed" });
  }
});

router.get("/issue/:key", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const detail = await fetchIssueDetail(req.params.key);
    if (viewer.role === "technician") {
      if (!viewer.jiraAccountId || detail.assignee?.accountId !== viewer.jiraAccountId) {
        return res.status(403).json({ issue: null, error: "Not authorized to view this ticket" });
      }
    }
    return res.json({ issue: detail, error: null });
  } catch (e) {
    return res.status(500).json({ issue: null, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

export default router;
