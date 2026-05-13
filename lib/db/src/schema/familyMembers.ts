import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const familyMembersTable = pgTable("family_members", {
  id: serial("id").primaryKey(),
  familyId: integer("family_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  nickname: text("nickname"),
  birthday: text("birthday"),
  birthdayApproximate: boolean("birthday_approximate").notNull().default(false),
  deathDate: text("death_date"),
  deathDateApproximate: boolean("death_date_approximate").notNull().default(false),
  hometown: text("hometown"),
  currentLocation: text("current_location"),
  occupation: text("occupation"),
  lunarBirthday: text("lunar_birthday"),
  languages: text("languages"),
  bio: text("bio"),
  profilePhotoUrl: text("profile_photo_url"),
  linkedUserId: integer("linked_user_id"),
  createdByUserId: integer("created_by_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertFamilyMemberSchema = createInsertSchema(familyMembersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFamilyMember = z.infer<typeof insertFamilyMemberSchema>;
export type FamilyMember = typeof familyMembersTable.$inferSelect;

export const relationshipsTable = pgTable("relationships", {
  id: serial("id").primaryKey(),
  familyId: integer("family_id").notNull(),
  fromMemberId: integer("from_member_id").notNull(),
  toMemberId: integer("to_member_id").notNull(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Relationship = typeof relationshipsTable.$inferSelect;
