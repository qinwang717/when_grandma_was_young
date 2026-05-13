import { Router } from "express";
import { db } from "@workspace/db";
import {
  familyInvitesTable,
  familyUserRolesTable,
  usersTable,
  activityLogTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { randomBytes } from "crypto";
import { requireAuth, type AuthedRequest } from "../lib/requireAuth";
import type { Request, Response } from "express";

const router = Router({ mergeParams: true });

async function checkFamilyAccess(familyId: number, userId: number): Promise<string | null> {
  const [role] = await db
    .select()
    .from(familyUserRolesTable)
    .where(and(eq(familyUserRolesTable.familyId, familyId), eq(familyUserRolesTable.userId, userId)))
    .limit(1);
  return role?.role ?? null;
}

router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const invites = await db
    .select()
    .from(familyInvitesTable)
    .where(eq(familyInvitesTable.familyId, familyId));

  const inviterIds = [...new Set(invites.map((i) => i.invitedByUserId))];
  const inviters = await Promise.all(
    inviterIds.map((uid) =>
      db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1),
    ),
  );
  const inviterMap = new Map(inviters.flat().map((u) => [u.id, u.name]));

  res.json(
    invites.map((i) => ({
      id: i.id,
      familyId: i.familyId,
      email: i.email,
      role: i.role,
      status: i.status,
      token: i.token,
      invitedByName: inviterMap.get(i.invitedByUserId) ?? "Unknown",
      createdAt: i.createdAt.toISOString(),
    })),
  );
});

router.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { email, role: inviteRole } = req.body ?? {};
  if (!email) {
    res.status(400).json({ error: "email is required" });
    return;
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [invite] = await db
    .insert(familyInvitesTable)
    .values({
      familyId,
      email,
      role: inviteRole ?? "contributor",
      status: "pending",
      token,
      invitedByUserId: userId,
      expiresAt,
    })
    .returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  res.status(201).json({
    id: invite.id,
    familyId: invite.familyId,
    email: invite.email,
    role: invite.role,
    status: invite.status,
    token: invite.token,
    invitedByName: user?.name ?? "Unknown",
    createdAt: invite.createdAt.toISOString(),
  });
});

router.post("/accept", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const { token } = req.body ?? {};

  if (!token) {
    res.status(400).json({ error: "token is required" });
    return;
  }

  const [invite] = await db
    .select()
    .from(familyInvitesTable)
    .where(and(eq(familyInvitesTable.token, token), eq(familyInvitesTable.familyId, familyId)))
    .limit(1);

  if (!invite) {
    res.status(404).json({ error: "Invite not found" });
    return;
  }

  if (invite.status !== "pending") {
    res.status(400).json({ error: "Invite is no longer valid" });
    return;
  }

  if (invite.expiresAt && invite.expiresAt < new Date()) {
    res.status(400).json({ error: "Invite has expired" });
    return;
  }

  await db
    .insert(familyUserRolesTable)
    .values({ familyId, userId, role: invite.role });

  await db
    .update(familyInvitesTable)
    .set({ status: "accepted" })
    .where(eq(familyInvitesTable.id, invite.id));

  await db.insert(activityLogTable).values({
    familyId,
    userId,
    type: "joined_family",
    description: "Joined the family",
    targetId: familyId,
    targetType: "family",
  });

  res.json({ success: true, role: invite.role });
});

router.delete("/:inviteId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const inviteId = parseInt(req.params.inviteId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  await db
    .update(familyInvitesTable)
    .set({ status: "revoked" })
    .where(and(eq(familyInvitesTable.id, inviteId), eq(familyInvitesTable.familyId, familyId)));

  res.json({ success: true });
});

export default router;
