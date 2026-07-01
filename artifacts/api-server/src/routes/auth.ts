import { Router } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db } from "@workspace/db";
import { profilesTable, userRolesTable, teamSeedTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

type UserHint = { email?: string; displayName?: string; avatarUrl?: string };

async function upsertProfile(userId: string, hint: UserHint = {}) {
  const existing = await db.select().from(profilesTable).where(eq(profilesTable.id, userId)).then((r) => r[0] ?? null);
  if (!existing) {
    const email = hint.email ?? "";
    const displayName = hint.displayName || email.split("@")[0] || userId.slice(0, 8);
    const avatarUrl = hint.avatarUrl ?? null;
    await db.insert(profilesTable).values({ id: userId, email, displayName, avatarUrl });
    const seed = email ? await db.select().from(teamSeedTable).where(eq(teamSeedTable.email, email)).then((r) => r[0] ?? null) : null;
    if (seed) {
      const existingRole = await db.select().from(userRolesTable).where(eq(userRolesTable.userId, userId)).then((r) => r[0] ?? null);
      if (!existingRole) await db.insert(userRolesTable).values({ userId, role: seed.role });
      if (seed.jiraAccountId) await db.update(profilesTable).set({ jiraAccountId: seed.jiraAccountId, updatedAt: new Date() }).where(eq(profilesTable.id, userId));
    }
  } else if (hint.email && !existing.email) {
    await db.update(profilesTable).set({ email: hint.email, updatedAt: new Date() }).where(eq(profilesTable.id, userId));
  }
  const [profile, roleRow] = await Promise.all([
    db.select().from(profilesTable).where(eq(profilesTable.id, userId)).then((r) => r[0]),
    db.select({ role: userRolesTable.role }).from(userRolesTable).where(eq(userRolesTable.userId, userId)).then((r) => r[0] ?? null),
  ]);
  return { ...profile!, role: roleRow?.role ?? null };
}

router.get("/profile", async (req, res) => {
  const { userId } = getAuth(req);
  console.log("CLERK USER ID =", userId);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const hint: UserHint = {
      email: req.query.email as string | undefined,
      displayName: req.query.displayName as string | undefined,
      avatarUrl: req.query.avatarUrl as string | undefined,
    };
    const profile = await upsertProfile(userId, hint);
    return res.json(profile);
  } catch (e) {
  console.error("PROFILE GET ERROR =", e);
  return res.status(500).json({
    error: e instanceof Error ? e.message : "Unknown error"
  });
}//catch (e) {
    //return res.status(500).json({ error: e instanceof Error ? e.message : "Unknown error" });
  //}
});

router.patch("/profile", async (req, res) => {
  const { userId } = getAuth(req);
  console.log("CLERK USER ID =", userId);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { displayName, jiraEmail, jiraAccountId, avatarUrl } = req.body;
    const updates: Partial<typeof profilesTable.$inferInsert> = { updatedAt: new Date() };
    if (displayName !== undefined) updates.displayName = displayName;
    if (jiraEmail !== undefined) updates.jiraEmail = jiraEmail;
    if (jiraAccountId !== undefined) updates.jiraAccountId = jiraAccountId;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;
    await db.update(profilesTable).set(updates).where(eq(profilesTable.id, userId));
    const profile = await upsertProfile(userId);
    return res.json(profile);
  }catch (e) {
  console.error("PROFILE PATCH ERROR =", e);
  return res.status(500).json({
    error: e instanceof Error ? e.message : "Unknown error"
  });
} //catch (e) {
    //return res.status(500).json({ error: e instanceof Error ? e.message : "Unknown error" });
  //}
});

router.post("/role", async (req, res) => {
  const { userId } = getAuth(req);
  console.log("CLERK USER ID =", userId);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { role } = req.body;
    if (!["manager", "technician"].includes(role)) return res.status(400).json({ ok: false, error: "Invalid role" });
    const profile = await db.select({ email: profilesTable.email }).from(profilesTable).where(eq(profilesTable.id, userId)).then((r) => r[0] ?? null);
    if (!profile?.email) return res.json({ ok: false, error: "Profile not found" });
    const seed = await db.select({ role: teamSeedTable.role }).from(teamSeedTable).where(eq(teamSeedTable.email, profile.email)).then((r) => r[0] ?? null);
    if (seed) return res.json({ ok: true, role: seed.role, locked: true });
    if (role === "manager") return res.status(403).json({ ok: false, error: "Manager role must be assigned by an administrator" });
    const existing = await db.select({ id: userRolesTable.id }).from(userRolesTable).where(eq(userRolesTable.userId, userId)).then((r) => r[0] ?? null);
    if (existing) {
      await db.update(userRolesTable).set({ role: role as "manager" | "technician" }).where(eq(userRolesTable.id, existing.id));
    } else {
      await db.insert(userRolesTable).values({ userId, role: role as "manager" | "technician" });
    }
    return res.json({ ok: true, role, locked: false });
  }catch (e) {
  console.error("ROLE ERROR =", e);
  return res.status(500).json({
    ok: false,
    error: e instanceof Error ? e.message : "Unknown error"
  });
} //catch (e) {
    //return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "Unknown error" });
  //}
});

export default router;
