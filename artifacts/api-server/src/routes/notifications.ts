import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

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
