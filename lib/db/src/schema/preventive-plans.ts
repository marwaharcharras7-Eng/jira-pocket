import { pgTable, text, boolean, timestamp, uuid, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const preventivePlansTable = pgTable("preventive_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  machineId: text("machine_id").notNull(),
  assigneeAccountId: text("assignee_account_id"),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  periodDays: integer("period_days").notNull().default(0),
  periodWeeks: integer("period_weeks").notNull().default(0),
  periodMonths: integer("period_months").notNull().default(0),
  periodYears: integer("period_years").notNull().default(0),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  occurrencesCount: integer("occurrences_count").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPreventivePlanSchema = createInsertSchema(preventivePlansTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPreventivePlan = z.infer<typeof insertPreventivePlanSchema>;
export type PreventivePlan = typeof preventivePlansTable.$inferSelect;
