import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const teamSeedTable = pgTable("team_seed", {
  email: text("email").primaryKey(),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["manager", "technician"] }).notNull(),
  jiraAccountId: text("jira_account_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTeamSeedSchema = createInsertSchema(teamSeedTable).omit({ createdAt: true });
export type InsertTeamSeed = z.infer<typeof insertTeamSeedSchema>;
export type TeamSeed = typeof teamSeedTable.$inferSelect;
