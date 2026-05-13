import { Router } from "express";
import { db } from "@workspace/db";
import {
  familyMembersTable,
  familyUserRolesTable,
  relationshipsTable,
  memoriesTable,
  activityLogTable,
} from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../lib/requireAuth";
import type { Request, Response } from "express";

const router = Router({ mergeParams: true });

async function checkFamilyAccess(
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

function formatMember(m: typeof familyMembersTable.$inferSelect, memoryCount = 0) {
  return {
    id: m.id,
    familyId: m.familyId,
    firstName: m.firstName,
    lastName: m.lastName,
    nickname: m.nickname,
    birthday: m.birthday,
    birthdayApproximate: m.birthdayApproximate,
    deathDate: m.deathDate,
    deathDateApproximate: m.deathDateApproximate,
    hometown: m.hometown,
    currentLocation: m.currentLocation,
    occupation: m.occupation,
    lunarBirthday: m.lunarBirthday,
    languages: m.languages,
    bio: m.bio,
    profilePhotoUrl: m.profilePhotoUrl,
    linkedUserId: m.linkedUserId,
    memoryCount,
    createdAt: m.createdAt.toISOString(),
  };
}

router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const members = await db
    .select()
    .from(familyMembersTable)
    .where(eq(familyMembersTable.familyId, familyId));

  const counts = await Promise.all(
    members.map((m) =>
      db
        .select({ count: count() })
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.familyId, familyId),
          ),
        ),
    ),
  );

  res.json(members.map((m, i) => formatMember(m, Number(counts[i]?.[0]?.count ?? 0))));
});

router.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || role === "viewer") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const {
    firstName,
    lastName,
    nickname,
    birthday,
    birthdayApproximate,
    deathDate,
    deathDateApproximate,
    hometown,
    currentLocation,
    occupation,
    bio,
    profilePhotoUrl,
    linkedUserId,
  } = req.body ?? {};

  if (!firstName || !lastName) {
    res.status(400).json({ error: "firstName and lastName are required" });
    return;
  }

  const [member] = await db
    .insert(familyMembersTable)
    .values({
      familyId,
      firstName,
      lastName,
      nickname: nickname ?? null,
      birthday: birthday ?? null,
      birthdayApproximate: birthdayApproximate ?? false,
      deathDate: deathDate ?? null,
      deathDateApproximate: deathDateApproximate ?? false,
      hometown: hometown ?? null,
      currentLocation: currentLocation ?? null,
      occupation: occupation ?? null,
      bio: bio ?? null,
      profilePhotoUrl: profilePhotoUrl ?? null,
      linkedUserId: linkedUserId ?? null,
      createdByUserId: userId,
    })
    .returning();

  await db.insert(activityLogTable).values({
    familyId,
    userId,
    type: "added_member",
    description: `Added family member ${firstName} ${lastName}`,
    targetId: member.id,
    targetType: "member",
  });

  res.status(201).json(formatMember(member, 0));
});

router.get("/:memberId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memberId = parseInt(req.params.memberId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [member] = await db
    .select()
    .from(familyMembersTable)
    .where(
      and(
        eq(familyMembersTable.id, memberId),
        eq(familyMembersTable.familyId, familyId),
      ),
    )
    .limit(1);

  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  const [memoryCount] = await db
    .select({ count: count() })
    .from(memoriesTable)
    .where(eq(memoriesTable.familyId, familyId));

  res.json(formatMember(member, Number(memoryCount?.count ?? 0)));
});

router.patch("/:memberId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memberId = parseInt(req.params.memberId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || role === "viewer") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const updates: Record<string, unknown> = {};
  const fields = [
    "firstName", "lastName", "nickname", "birthday", "birthdayApproximate",
    "deathDate", "deathDateApproximate", "hometown", "currentLocation",
    "occupation", "lunarBirthday", "languages", "bio", "profilePhotoUrl", "linkedUserId",
  ];

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      const dbField = field.replace(/([A-Z])/g, (m) => `_${m.toLowerCase()}`);
      updates[dbField] = req.body[field];
    }
  }

  const [member] = await db
    .update(familyMembersTable)
    .set(updates)
    .where(
      and(
        eq(familyMembersTable.id, memberId),
        eq(familyMembersTable.familyId, familyId),
      ),
    )
    .returning();

  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  res.json(formatMember(member, 0));
});

router.delete("/:memberId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memberId = parseInt(req.params.memberId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  await db
    .delete(familyMembersTable)
    .where(
      and(
        eq(familyMembersTable.id, memberId),
        eq(familyMembersTable.familyId, familyId),
      ),
    );

  res.json({ success: true });
});

router.get("/:memberId/memories", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memberId = parseInt(req.params.memberId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const memories = await db
    .select()
    .from(memoriesTable)
    .where(eq(memoriesTable.familyId, familyId));

  const memberMemories = memories.filter(
    (m) =>
      m.relatedMemberIds?.includes(memberId) &&
      (m.visibility === "family" || m.visibility === "shared" || m.createdByUserId === userId),
  );

  res.json(
    memberMemories.map((m) => ({
      id: m.id,
      familyId: m.familyId,
      title: m.title,
      content: m.content,
      type: m.type,
      visibility: m.visibility,
      source: m.source,
      confidence: m.confidence,
      date: m.date,
      dateApproximate: m.dateApproximate,
      location: m.location,
      tags: m.tags,
      relatedMemberIds: m.relatedMemberIds,
      mediaUrls: m.mediaUrls,
      createdByUserId: m.createdByUserId,
      createdAt: m.createdAt.toISOString(),
    })),
  );
});

export default router;
