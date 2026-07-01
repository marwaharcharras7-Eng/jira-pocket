import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { searchIssues } from "../lib/jira.js";
import { resolveViewer } from "../lib/db-helpers.js";
import { daysSince } from "../lib/backlog.js";

const router = Router();

router.get("/", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const items = await db.select().from(notificationsTable).where(eq(notificationsTable.userId, userId)).orderBy(notificationsTable.createdAt);
    return res.json(items.map((n) => ({ id: n.id, type: n.type, title: n.title, message: n.message, link: n.link, read: n.read, createdAt: n.createdAt?.toISOString() ?? new Date().toISOString() })).reverse());
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/sync", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const viewer = await resolveViewer(userId);
    const PROJECT_KEY = "CMV";
    const base = `project = ${PROJECT_KEY}`;
    const jql = viewer.role === "technician" && viewer.jiraAccountId
      ? `${base} AND assignee = "${viewer.jiraAccountId}" AND updated >= -14d ORDER BY updated DESC`
      : `${base} AND updated >= -14d ORDER BY updated DESC`;

    const issues = await searchIssues(jql, 50);

    const existing = await db.select({ eventId: notificationsTable.eventId })
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, userId));
    const existingIds = new Set(existing.map((e) => e.eventId).filter(Boolean));

    const toInsert: typeof notificationsTable.$inferInsert[] = [];

    for (const issue of issues) {
      const fields = issue.fields;
      const key = issue.key;
      const title = fields.summary;
      const status = fields.status?.name ?? "Unknown";
      const priority = fields.priority?.name ?? "";
      const assignee = fields.assignee?.displayName ?? "Unassigned";
      const days = daysSince(fields.updated);

      if (days > 14) continue;

      // High priority open tickets
      if (priority === "High" && fields.status?.statusCategory?.key !== "done") {
        const evtId = `high-priority-${key}`;
        if (!existingIds.has(evtId)) {
          toInsert.push({
            userId,
            type: "warning",
            title: `High priority: ${key}`,
            message: `"${title.slice(0, 80)}" is HIGH priority and still ${status}.`,
            link: `/notifications/${key}`,
            read: false,
            issueKey: key,
            eventId: evtId,
          });
          existingIds.add(evtId);
        }
      }

      // Recently updated tickets (last 2 days)
      if (days <= 2) {
        const evtId = `updated-${key}-${new Date(fields.updated).toDateString()}`;
        if (!existingIds.has(evtId)) {
          toInsert.push({
            userId,
            type: "info",
            title: `${key} updated`,
            message: `"${title.slice(0, 80)}" → ${status} (assignee: ${assignee})`,
            link: `/notifications/${key}`,
            read: false,
            issueKey: key,
            eventId: evtId,
          });
          existingIds.add(evtId);
        }
      }

      // Stale in-progress tickets (stuck > 3 days)
      if (fields.status?.statusCategory?.key === "indeterminate" && days > 3) {
        const evtId = `stale-${key}`;
        if (!existingIds.has(evtId)) {
          toInsert.push({
            userId,
            type: "warning",
            title: `Stale ticket: ${key}`,
            message: `"${title.slice(0, 80)}" has been In Progress for ${Math.floor(days)} days without update.`,
            link: `/notifications/${key}`,
            read: false,
            issueKey: key,
            eventId: evtId,
          });
          existingIds.add(evtId);
        }
      }

      // Done tickets (completed recently)
      if (fields.status?.statusCategory?.key === "done" && days <= 3) {
        const evtId = `done-${key}-${new Date(fields.updated).toDateString()}`;
        if (!existingIds.has(evtId)) {
          toInsert.push({
            userId,
            type: "info",
            title: `${key} completed`,
            message: `"${title.slice(0, 80)}" was marked as ${status}.`,
            link: `/notifications/${key}`,
            read: false,
            issueKey: key,
            eventId: evtId,
          });
          existingIds.add(evtId);
        }
      }
    }

    if (toInsert.length > 0) {
      await db.insert(notificationsTable).values(toInsert);
    }

    const all = await db.select().from(notificationsTable).where(eq(notificationsTable.userId, userId)).orderBy(notificationsTable.createdAt);
    return res.json({
      synced: toInsert.length,
      items: all.map((n) => ({ id: n.id, type: n.type, title: n.title, message: n.message, link: n.link, read: n.read, createdAt: n.createdAt?.toISOString() ?? new Date().toISOString() })).reverse(),
    });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "Sync failed" });
  }
});

router.post("/mark-all-read", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await db.update(notificationsTable).set({ read: true }).where(and(eq(notificationsTable.userId, userId), eq(notificationsTable.read, false)));
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/:id/read", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await db.update(notificationsTable).set({ read: true }).where(and(eq(notificationsTable.id, req.params.id), eq(notificationsTable.userId, userId)));
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

export default router;
