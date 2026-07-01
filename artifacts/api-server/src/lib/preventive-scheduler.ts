import { db } from "@workspace/db";
import { preventivePlansTable } from "@workspace/db";
import { eq, lte, and } from "drizzle-orm";
import { createJiraIssue } from "./jira-write.js";

export function advanceNextRun(from: Date, p: { periodDays: number; periodWeeks: number; periodMonths: number; periodYears: number }): Date {
  const d = new Date(from.getTime());
  if (p.periodYears) d.setUTCFullYear(d.getUTCFullYear() + p.periodYears);
  if (p.periodMonths) d.setUTCMonth(d.getUTCMonth() + p.periodMonths);
  if (p.periodWeeks) d.setUTCDate(d.getUTCDate() + p.periodWeeks * 7);
  if (p.periodDays) d.setUTCDate(d.getUTCDate() + p.periodDays);
  return d;
}

function periodIsZero(p: { periodDays: number; periodWeeks: number; periodMonths: number; periodYears: number }) {
  return !p.periodDays && !p.periodWeeks && !p.periodMonths && !p.periodYears;
}

export async function runDuePreventivePlans(now = new Date()) {
  const plans = await db.select().from(preventivePlansTable)
    .where(and(eq(preventivePlansTable.active, true), lte(preventivePlansTable.nextRunAt, now)));
  const created: Array<{ planId: string; jiraKey: string }> = [];
  const failed: Array<{ planId: string; error: string }> = [];
  for (const plan of plans) {
    try {
      const { key } = await createJiraIssue({
        summary: `${plan.machineId} - ${plan.title}`,
        description: plan.description ?? undefined,
        machineId: plan.machineId,
        assigneeAccountId: plan.assigneeAccountId,
        issueType: "Preventive",
      });
      let nextRunAt: Date | null = null;
      let active = true;
      const period = { periodDays: plan.periodDays, periodWeeks: plan.periodWeeks, periodMonths: plan.periodMonths, periodYears: plan.periodYears };
      if (periodIsZero(period)) { active = false; } else {
        let next = advanceNextRun(plan.nextRunAt, period);
        while (next.getTime() <= now.getTime()) next = advanceNextRun(next, period);
        nextRunAt = next;
      }
      await db.update(preventivePlansTable).set({
        lastRunAt: now,
        occurrencesCount: plan.occurrencesCount + 1,
        ...(nextRunAt ? { nextRunAt } : {}),
        active,
        updatedAt: now,
      }).where(eq(preventivePlansTable.id, plan.id));
      created.push({ planId: plan.id, jiraKey: key });
    } catch (e) {
      failed.push({ planId: plan.id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { created, failed, scanned: plans.length };
}
