import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { preventivePlansTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireManagerRole } from "../lib/db-helpers.js";
import { runDuePreventivePlans } from "../lib/preventive-scheduler.js";

const router = Router();

router.get("/", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    const plans = await db.select().from(preventivePlansTable).orderBy(asc(preventivePlansTable.nextRunAt));
    return res.json(plans.map((p) => ({
      id: p.id, title: p.title, description: p.description, machineId: p.machineId,
      assigneeAccountId: p.assigneeAccountId, startAt: p.startAt?.toISOString() ?? "",
      periodDays: p.periodDays, periodWeeks: p.periodWeeks, periodMonths: p.periodMonths, periodYears: p.periodYears,
      nextRunAt: p.nextRunAt?.toISOString() ?? "", lastRunAt: p.lastRunAt?.toISOString() ?? null,
      occurrencesCount: p.occurrencesCount, active: p.active, createdBy: p.createdBy,
      createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
    })));
  } catch (e) {
    return res.status(e instanceof Error && e.message.includes("Only managers") ? 403 : 500).json({ error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    const { title, description, machineId, assigneeAccountId, startAt, periodDays, periodWeeks, periodMonths, periodYears } = req.body;
    if (!title || !machineId || !startAt) return res.status(400).json({ error: "title, machineId, startAt are required" });
    const startDate = new Date(startAt);
    if (Number.isNaN(startDate.getTime())) return res.status(400).json({ error: "Invalid start date" });
    const [plan] = await db.insert(preventivePlansTable).values({
      title, description: description ?? null, machineId: machineId.toUpperCase(),
      assigneeAccountId: assigneeAccountId ?? null, startAt: startDate,
      periodDays: periodDays ?? 0, periodWeeks: periodWeeks ?? 0, periodMonths: periodMonths ?? 0, periodYears: periodYears ?? 0,
      nextRunAt: startDate, createdBy: userId,
    }).returning();
    return res.status(201).json({
      id: plan.id, title: plan.title, description: plan.description, machineId: plan.machineId,
      assigneeAccountId: plan.assigneeAccountId, startAt: plan.startAt?.toISOString() ?? "",
      periodDays: plan.periodDays, periodWeeks: plan.periodWeeks, periodMonths: plan.periodMonths, periodYears: plan.periodYears,
      nextRunAt: plan.nextRunAt?.toISOString() ?? "", lastRunAt: null, occurrencesCount: plan.occurrencesCount,
      active: plan.active, createdBy: plan.createdBy, createdAt: plan.createdAt?.toISOString() ?? new Date().toISOString(),
    });
  } catch (e) {
    return res.status(e instanceof Error && e.message.includes("Only managers") ? 403 : 500).json({ error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/run-now", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    const report = await runDuePreventivePlans();
    return res.json({ ...report, error: null });
  } catch (e) {
    return res.status(e instanceof Error && e.message.includes("Only managers") ? 403 : 500).json({ created: [], failed: [], scanned: 0, error: e instanceof Error ? e.message : "Run failed" });
  }
});

router.delete("/:id", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    await db.delete(preventivePlansTable).where(eq(preventivePlansTable.id, req.params.id));
    return res.json({ ok: true });
  } catch (e) {
    return res.status(e instanceof Error && e.message.includes("Only managers") ? 403 : 500).json({ ok: false, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

router.post("/:id/toggle", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    await requireManagerRole(userId);
    const { active } = req.body;
    await db.update(preventivePlansTable).set({ active, updatedAt: new Date() }).where(eq(preventivePlansTable.id, req.params.id));
    return res.json({ ok: true });
  } catch (e) {
    return res.status(e instanceof Error && e.message.includes("Only managers") ? 403 : 500).json({ ok: false, error: e instanceof Error ? e.message : "Unknown error" });
  }
});

export default router;
