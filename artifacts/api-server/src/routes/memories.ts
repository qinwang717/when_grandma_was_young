import { Router } from "express";
import { db } from "@workspace/db";
import { memoriesTable, familyUserRolesTable, usersTable, activityLogTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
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

function formatMemory(m: typeof memoriesTable.$inferSelect, createdByName = "Unknown") {
  return {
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
    createdByName,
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

  const memories = await db
    .select()
    .from(memoriesTable)
    .where(eq(memoriesTable.familyId, familyId));

  const visible = memories.filter(
    (m) =>
      m.visibility === "family" ||
      m.visibility === "shared" ||
      m.createdByUserId === userId,
  );

  const userIds = [...new Set(visible.map((m) => m.createdByUserId))];
  const creators = await Promise.all(
    userIds.map((uid) =>
      db.select().from(usersTable).where(eq(usersTable.id, uid)).limit(1),
    ),
  );
  const creatorMap = new Map(creators.flat().map((u) => [u.id, u.name]));

  res.json(visible.map((m) => formatMemory(m, creatorMap.get(m.createdByUserId))));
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
    title, content, type, visibility, source, confidence,
    date, dateApproximate, location, tags, relatedMemberIds, mediaUrls,
  } = req.body ?? {};

  if (!title) {
    res.status(400).json({ error: "title is required" });
    return;
  }

  const [memory] = await db
    .insert(memoriesTable)
    .values({
      familyId,
      title,
      content: content ?? null,
      type: type ?? "story",
      visibility: visibility ?? "family",
      source: source ?? "first_hand",
      confidence: confidence ?? "certain",
      date: date ?? null,
      dateApproximate: dateApproximate ?? false,
      location: location ?? null,
      tags: tags ?? [],
      relatedMemberIds: relatedMemberIds ?? [],
      mediaUrls: mediaUrls ?? [],
      createdByUserId: userId,
    })
    .returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  await db.insert(activityLogTable).values({
    familyId,
    userId,
    type: "added_memory",
    description: `Added memory: ${title}`,
    targetId: memory.id,
    targetType: "memory",
  });

  res.status(201).json(formatMemory(memory, user?.name));
});

router.get("/:memoryId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memoryId = parseInt(req.params.memoryId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [memory] = await db
    .select()
    .from(memoriesTable)
    .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.familyId, familyId)))
    .limit(1);

  if (!memory) {
    res.status(404).json({ error: "Memory not found" });
    return;
  }

  if (
    memory.visibility === "private" &&
    memory.createdByUserId !== userId
  ) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, memory.createdByUserId)).limit(1);
  res.json(formatMemory(memory, user?.name));
});

router.patch("/:memoryId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memoryId = parseInt(req.params.memoryId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || role === "viewer") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [existing] = await db
    .select()
    .from(memoriesTable)
    .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.familyId, familyId)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Memory not found" });
    return;
  }

  if (existing.createdByUserId !== userId && role !== "owner" && role !== "admin") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const allowed = [
    "title", "content", "type", "visibility", "source", "confidence",
    "date", "date_approximate", "location", "tags", "related_member_ids", "media_urls",
  ];
  const updates: Record<string, unknown> = {};
  const bodyMap: Record<string, string> = {
    title: "title", content: "content", type: "type", visibility: "visibility",
    source: "source", confidence: "confidence", date: "date",
    dateApproximate: "date_approximate", location: "location",
    tags: "tags", relatedMemberIds: "related_member_ids", mediaUrls: "media_urls",
  };
  for (const [camel, snake] of Object.entries(bodyMap)) {
    if (req.body[camel] !== undefined) updates[snake] = req.body[camel];
  }

  const [memory] = await db
    .update(memoriesTable)
    .set(updates)
    .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.familyId, familyId)))
    .returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  res.json(formatMemory(memory, user?.name));
});

router.delete("/:memoryId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const memoryId = parseInt(req.params.memoryId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [existing] = await db
    .select()
    .from(memoriesTable)
    .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.familyId, familyId)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Memory not found" });
    return;
  }

  if (existing.createdByUserId !== userId && role !== "owner" && role !== "admin") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  await db
    .delete(memoriesTable)
    .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.familyId, familyId)));

  res.json({ success: true });
});

export default router;
