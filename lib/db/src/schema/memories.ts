import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const memoriesTable = pgTable("memories", {
  id: serial("id").primaryKey(),
  familyId: integer("family_id").notNull(),
  title: text("title").notNull(),
  content: text("content"),
  type: text("type").notNull().default("story"),
  visibility: text("visibility").notNull().default("family"),
  source: text("source").notNull().default("first_hand"),
  confidence: text("confidence").notNull().default("certain"),
  date: text("date"),
  dateApproximate: boolean("date_approximate").notNull().default(false),
  location: text("location"),
  tags: text("tags").array().notNull().default([]),
  relatedMemberIds: integer("related_member_ids").array().notNull().default([]),
  mediaUrls: text("media_urls").array().notNull().default([]),
  createdByUserId: integer("created_by_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertMemorySchema = createInsertSchema(memoriesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMemory = z.infer<typeof insertMemorySchema>;
export type Memory = typeof memoriesTable.$inferSelect;

export const memoryVisibilityTable = pgTable("memory_visibility", {
  id: serial("id").primaryKey(),
  memoryId: integer("memory_id").notNull(),
  userId: integer("user_id").notNull(),
});

export type MemoryVisibility = typeof memoryVisibilityTable.$inferSelect;
