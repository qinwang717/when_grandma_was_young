import { Router } from "express";
import { db } from "@workspace/db";
import { relationshipsTable, familyUserRolesTable } from "@workspace/db";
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

router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  if (!await checkFamilyAccess(familyId, userId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const rels = await db
    .select()
    .from(relationshipsTable)
    .where(eq(relationshipsTable.familyId, familyId));

  res.json(rels.map((r) => ({
    id: r.id,
    familyId: r.familyId,
    fromMemberId: r.fromMemberId,
    toMemberId: r.toMemberId,
    type: r.type,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || role === "viewer") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { fromMemberId, toMemberId, type } = req.body ?? {};
  if (!fromMemberId || !toMemberId || !type) {
    res.status(400).json({ error: "fromMemberId, toMemberId, and type are required" });
    return;
  }

  const [rel] = await db
    .insert(relationshipsTable)
    .values({ familyId, fromMemberId, toMemberId, type })
    .returning();

  res.status(201).json({
    id: rel.id,
    familyId: rel.familyId,
    fromMemberId: rel.fromMemberId,
    toMemberId: rel.toMemberId,
    type: rel.type,
    createdAt: rel.createdAt.toISOString(),
  });
});

router.delete("/:relationshipId", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const familyId = parseInt(req.params.familyId as string);
  const relationshipId = parseInt(req.params.relationshipId as string);

  const role = await checkFamilyAccess(familyId, userId);
  if (!role || (role !== "owner" && role !== "admin")) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  await db
    .delete(relationshipsTable)
    .where(and(eq(relationshipsTable.id, relationshipId), eq(relationshipsTable.familyId, familyId)));

  res.json({ success: true });
});

export default router;
