import { Router } from "express";
import { db } from "@workspace/db";
import {
  familiesTable,
  familyUserRolesTable,
  familyMembersTable,
  memoriesTable,
  activityLogTable,
  usersTable,
} from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/requireAuth";
import type { Request, Response } from "express";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;

  const roles = await db
    .select({
      role: familyUserRolesTable.role,
      familyId: familyUserRolesTable.familyId,
    })
    .from(familyUserRolesTable)
    .where(eq(familyUserRolesTable.userId, userId));

  if (roles.length === 0) {
    res.json([]);
    return;
  }

  const familyIds = roles.map((r) => r.familyId);
  const roleMap = new Map(roles.map((r) => [r.familyId, r.role]));

  const families = await db
    .select()
    .from(familiesTable)
    .where(eq(familiesTable.id, familyIds[0]));

  const allFamilies = await Promise.all(
    familyIds.map((fid) =>
      db.select().from(familiesTable).where(eq(familiesTable.id, fid)).limit(1),
    ),
  );

  const result = allFamilies
    .flat()
    .map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      coverPhotoUrl: f.coverPhotoUrl,
      ownerId: f.ownerId,
      myRole: roleMap.get(f.id) ?? "viewer",
      createdAt: f.createdAt.toISOString(),
    }));

  res.json(result);
});

router.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const { name, description } = req.body ?? {};

  if (!name) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const [family] = await db
    .insert(familiesTable)
    .values({ name, description: description ?? null, ownerId: userId })
    .returning();

  await db.insert(familyUserRolesTable).values({
    familyId: family.id,
    userId,
    role: "owner",
  });

  res.status(201).json({
    id: family.id,
    name: family.name,
    description: family.description,
    coverPhotoUrl: family.coverPhotoUrl,
    ownerId: family.ownerId,
    myRole: "owner",
    createdAt: family.createdAt.toISOString(),
  });
});

async function getFamilyRole(
  familyId: number,
  userId: number,
): Promise<string | null> {
  const [role] = await db
    .select()
    .from(familyUserRolesTable)
    .where(
      and(
        eq(familyUserRolesTable.familyId, familyId),
        eq(familyUserRolesTable.userId, userId),
      ),
    )
    .limit(1);
  return role?.role ?? null;
}

router.get("/:familyId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await getFamilyRole(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [family] = await db
    .select()
    .from(familiesTable)
    .where(eq(familiesTable.id, familyId))
    .limit(1);

  if (!family) {
    res.status(404).json({ error: "Family not found" });
    return;
  }

  res.json({
    id: family.id,
    name: family.name,
    description: family.description,
    coverPhotoUrl: family.coverPhotoUrl,
    ownerId: family.ownerId,
    myRole: role,
    createdAt: family.createdAt.toISOString(),
  });
});

router.patch("/:familyId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await getFamilyRole(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { name, description, coverPhotoUrl } = req.body ?? {};
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (coverPhotoUrl !== undefined) updates.coverPhotoUrl = coverPhotoUrl;

  const [family] = await db
    .update(familiesTable)
    .set(updates)
    .where(eq(familiesTable.id, familyId))
    .returning();

  res.json({
    id: family.id,
    name: family.name,
    description: family.description,
    coverPhotoUrl: family.coverPhotoUrl,
    ownerId: family.ownerId,
    myRole: role,
    createdAt: family.createdAt.toISOString(),
  });
});

router.get("/:familyId/stats", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await getFamilyRole(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [memberCountResult] = await db
    .select({ count: count() })
    .from(familyMembersTable)
    .where(eq(familyMembersTable.familyId, familyId));

  const [memoryCountResult] = await db
    .select({ count: count() })
    .from(memoriesTable)
    .where(eq(memoriesTable.familyId, familyId));

  const [contributorCountResult] = await db
    .select({ count: count() })
    .from(familyUserRolesTable)
    .where(eq(familyUserRolesTable.familyId, familyId));

  res.json({
    memberCount: Number(memberCountResult?.count ?? 0),
    memoryCount: Number(memoryCountResult?.count ?? 0),
    generationDepth: 3,
    contributorCount: Number(contributorCountResult?.count ?? 0),
  });
});

router.get("/:familyId/activity", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await getFamilyRole(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const activities = await db
    .select({
      id: activityLogTable.id,
      type: activityLogTable.type,
      description: activityLogTable.description,
      targetId: activityLogTable.targetId,
      targetType: activityLogTable.targetType,
      createdAt: activityLogTable.createdAt,
      userId: activityLogTable.userId,
    })
    .from(activityLogTable)
    .where(eq(activityLogTable.familyId, familyId))
    .limit(50);

  const userIds = [...new Set(activities.map((a) => a.userId))];
  const actorUsers = await Promise.all(
    userIds.map((uid) =>
      db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1),
    ),
  );
  const actorMap = new Map(actorUsers.flat().map((u) => [u.id, u.name]));

  res.json(
    activities.map((a) => ({
      id: a.id,
      type: a.type,
      actorName: actorMap.get(a.userId) ?? "Unknown",
      description: a.description,
      targetId: a.targetId,
      targetType: a.targetType,
      createdAt: a.createdAt.toISOString(),
    })),
  );
});

router.get("/:familyId/members-role", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await getFamilyRole(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const roles = await db
    .select()
    .from(familyUserRolesTable)
    .where(eq(familyUserRolesTable.familyId, familyId));

  const userIds = roles.map((r) => r.userId);
  const users = await Promise.all(
    userIds.map((uid) =>
      db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1),
    ),
  );
  const userMap = new Map(users.flat().map((u) => [u.id, u]));

  res.json(
    roles.map((r) => ({
      userId: r.userId,
      name: userMap.get(r.userId)?.name ?? "Unknown",
      email: userMap.get(r.userId)?.email ?? "",
      role: r.role,
      joinedAt: r.joinedAt.toISOString(),
    })),
  );
});

router.patch("/:familyId/members-role/:userId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const actingUserId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const targetUserId = parseInt(req.params.userId as string);

  const role = await getFamilyRole(familyId, actingUserId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { role: newRole } = req.body ?? {};
  if (!newRole) {
    res.status(400).json({ error: "role is required" });
    return;
  }

  const [updated] = await db
    .update(familyUserRolesTable)
    .set({ role: newRole })
    .where(
      and(
        eq(familyUserRolesTable.familyId, familyId),
        eq(familyUserRolesTable.userId, targetUserId),
      ),
    )
    .returning();

  res.json({ userId: updated.userId, role: updated.role });
});

export default router;
