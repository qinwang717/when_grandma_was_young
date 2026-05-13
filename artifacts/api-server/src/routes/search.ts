import { Router } from "express";
import { db } from "@workspace/db";
import { familyMembersTable, memoriesTable, familyUserRolesTable } from "@workspace/db";
import { eq, and, ilike, or } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/requireAuth";
import type { Request, Response } from "express";

const router = Router({ mergeParams: true });

router.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const [role] = await db
    .select()
    .from(familyUserRolesTable)
    .where(and(eq(familyUserRolesTable.familyId, familyId), eq(familyUserRolesTable.userId, userId)))
    .limit(1);

  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { q, entityType } = req.body ?? {};
  if (!q) {
    res.status(400).json({ error: "q is required" });
    return;
  }

  const searchTerm = `%${q}%`;

  let members: typeof familyMembersTable.$inferSelect[] = [];
  let memories: typeof memoriesTable.$inferSelect[] = [];

  if (!entityType || entityType === "all" || entityType === "member") {
    members = await db
      .select()
      .from(familyMembersTable)
      .where(
        and(
          eq(familyMembersTable.familyId, familyId),
          or(
            ilike(familyMembersTable.firstName, searchTerm),
            ilike(familyMembersTable.lastName, searchTerm),
            ilike(familyMembersTable.nickname, searchTerm),
            ilike(familyMembersTable.occupation, searchTerm),
            ilike(familyMembersTable.bio, searchTerm),
          ),
        ),
      )
      .limit(20);
  }

  if (!entityType || entityType === "all" || entityType === "memory") {
    memories = await db
      .select()
      .from(memoriesTable)
      .where(
        and(
          eq(memoriesTable.familyId, familyId),
          or(
            ilike(memoriesTable.title, searchTerm),
            ilike(memoriesTable.content, searchTerm),
            ilike(memoriesTable.location, searchTerm),
          ),
        ),
      )
      .limit(20);

    memories = memories.filter(
      (m) =>
        m.visibility === "family" ||
        m.visibility === "shared" ||
        m.createdByUserId === userId,
    );
  }

  res.json({
    members: members.map((m) => ({
      id: m.id,
      familyId: m.familyId,
      firstName: m.firstName,
      lastName: m.lastName,
      nickname: m.nickname,
      profilePhotoUrl: m.profilePhotoUrl,
      birthday: m.birthday,
    })),
    memories: memories.map((m) => ({
      id: m.id,
      familyId: m.familyId,
      title: m.title,
      type: m.type,
      visibility: m.visibility,
      date: m.date,
      createdAt: m.createdAt.toISOString(),
    })),
  });
});

export default router;
