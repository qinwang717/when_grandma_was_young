import { getAuth, clerkClient } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthedRequest extends Request {
  userId: number;
  clerkId: string;
}

async function jitProvisionUser(clerkId: string) {
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, clerkId))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const clerkUser = await clerkClient().users.getUser(clerkId);
  const email =
    clerkUser.emailAddresses?.[0]?.emailAddress ?? `${clerkId}@unknown.local`;
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    clerkUser.username ||
    email.split("@")[0];

  const [user] = await db
    .insert(usersTable)
    .values({ clerkId, email, name, avatarUrl: clerkUser.imageUrl ?? null })
    .returning();

  return user;
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const auth = getAuth(req);
  const clerkId = auth?.userId;

  if (!clerkId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const user = await jitProvisionUser(clerkId);
    (req as AuthedRequest).userId = user.id;
    (req as AuthedRequest).clerkId = clerkId;
    next();
  } catch (err) {
    res.status(500).json({ error: "Failed to provision user" });
  }
};

export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const auth = getAuth(req);
  const clerkId = auth?.userId;

  if (clerkId) {
    try {
      const user = await jitProvisionUser(clerkId);
      (req as AuthedRequest).userId = user.id;
      (req as AuthedRequest).clerkId = clerkId;
    } catch {
      // ignore
    }
  }

  next();
};
