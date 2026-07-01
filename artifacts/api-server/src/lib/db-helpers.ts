import { db } from "@workspace/db";
import { profilesTable, userRolesTable, teamSeedTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type Viewer = { role: "manager" | "technician" | null; jiraAccountId: string | null; displayName: string | null };

export async function resolveViewer(userId: string): Promise<Viewer> {
  const [roleRow, profile] = await Promise.all([
    db.select({ role: userRolesTable.role }).from(userRolesTable).where(eq(userRolesTable.userId, userId)).then((r) => r[0] ?? null),
    db.select({ jiraAccountId: profilesTable.jiraAccountId, displayName: profilesTable.displayName }).from(profilesTable).where(eq(profilesTable.id, userId)).then((r) => r[0] ?? null),
  ]);
  return { role: (roleRow?.role as Viewer["role"]) ?? null, jiraAccountId: profile?.jiraAccountId ?? null, displayName: profile?.displayName ?? null };
}

export async function requireManagerRole(userId: string) {
  const row = await db.select({ role: userRolesTable.role }).from(userRolesTable).where(eq(userRolesTable.userId, userId)).then((r) => r[0] ?? null);
  if (row?.role !== "manager") throw new Error("Only managers can access this");
}
