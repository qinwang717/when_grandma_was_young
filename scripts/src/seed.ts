import { db } from "@workspace/db";
import {
  usersTable,
  familiesTable,
  familyUserRolesTable,
  familyMembersTable,
  relationshipsTable,
  memoriesTable,
} from "@workspace/db";

async function seed() {
  console.log("Seeding 4-generation Li Family mock data...");

  // ── Clear existing data (FK order) ─────────────────────────────────────────
  await db.delete(memoriesTable);
  await db.delete(relationshipsTable);
  await db.delete(familyMembersTable);
  await db.delete(familyUserRolesTable);
  await db.delete(familiesTable);
  console.log("Cleared existing data.");

  // ── Resolve the owner ───────────────────────────────────────────────────────
  // Use the first real Clerk user if one exists, otherwise create a mock.
  const existingUsers = await db.select().from(usersTable);
  const realUser = existingUsers.find((u) => !u.clerkId.startsWith("mock_"));

  let ownerUserId: number;
  if (realUser) {
    ownerUserId = realUser.id;
    console.log(`Using real user "${realUser.name}" (id ${ownerUserId}) as owner.`);
  } else {
    const [u] = await db
      .insert(usersTable)
      .values({ clerkId: "mock_user_001", email: "lihua@example.com", name: "Li Hua" })
      .onConflictDoNothing()
      .returning();
    ownerUserId = u?.id ?? existingUsers.find((x) => x.clerkId === "mock_user_001")!.id;
    console.log(`Created mock owner Li Hua (id ${ownerUserId}).`);
  }

  // ── Upsert mock secondary users ─────────────────────────────────────────────
  const mockUsers = [
    { clerkId: "mock_user_002", email: "lina@example.com",    name: "Li Na",    personKey: "person_003" },
    { clerkId: "mock_user_003", email: "liqiang@example.com", name: "Li Qiang", personKey: "person_002" },
    { clerkId: "mock_user_004", email: "lijun@example.com",   name: "Li Jun",   personKey: "person_011" },
    { clerkId: "mock_user_005", email: "litao@example.com",   name: "Li Tao",   personKey: "person_012" },
  ];

  const mockUserIdMap: Record<string, number> = {}; // personKey → dbId
  for (const mu of mockUsers) {
    const existing = existingUsers.find((u) => u.clerkId === mu.clerkId);
    if (existing) {
      mockUserIdMap[mu.personKey] = existing.id;
    } else {
      const [inserted] = await db
        .insert(usersTable)
        .values({ clerkId: mu.clerkId, email: mu.email, name: mu.name })
        .returning();
      mockUserIdMap[mu.personKey] = inserted.id;
      console.log(`  Created mock user ${mu.name} (id ${inserted.id})`);
    }
  }

  // ── Create family ───────────────────────────────────────────────────────────
  const [family] = await db
    .insert(familiesTable)
    .values({
      name: "Li Family Memory Tree",
      description: "A shared family archive rooted from each authorized user's own perspective.",
      ownerId: ownerUserId,
    })
    .returning();
  console.log(`Created family "${family.name}" (id ${family.id})`);

  // ── Assign roles ────────────────────────────────────────────────────────────
  await db.insert(familyUserRolesTable).values([
    { familyId: family.id, userId: ownerUserId,                        role: "owner" },
    { familyId: family.id, userId: mockUserIdMap["person_003"],        role: "admin" },
    { familyId: family.id, userId: mockUserIdMap["person_002"],        role: "admin" },
    { familyId: family.id, userId: mockUserIdMap["person_011"],        role: "contributor" },
    { familyId: family.id, userId: mockUserIdMap["person_012"],        role: "contributor" },
  ]);
  console.log("Assigned 5 roles.");

  // ── Family members ──────────────────────────────────────────────────────────
  // person_001 (Li Hua) → linked to the owner user
  type MemberRow = {
    familyId: number;
    firstName: string;
    lastName: string;
    nickname?: string | null;
    birthday?: string | null;
    birthdayApproximate: boolean;
    deathDate?: string | null;
    deathDateApproximate: boolean;
    hometown?: string | null;
    currentLocation?: string | null;
    occupation?: string | null;
    bio?: string | null;
    linkedUserId?: number | null;
    createdByUserId: number;
  };

  function splitName(full: string): [string, string] {
    // Names are "Surname Givenname" — first token is surname (last name in Western terms),
    // rest is given name. Store as firstName=given, lastName=family to match DB columns.
    const parts = full.trim().split(/\s+/);
    if (parts.length === 1) return [parts[0], ""];
    const [surname, ...given] = parts;
    return [given.join(" "), surname];
  }

  const memberDefs: Array<{
    key: string;
    name: string;
    nickname?: string;
    birth_date: string;
    death_date?: string;
    hometown?: string;
    current_location?: string;
    occupation?: string;
    bio?: string;
    linkedPersonKey?: string; // which mock user this person is linked to
  }> = [
    { key: "person_001", name: "Li Hua",       nickname: "Hua",     birth_date: "1998-06-12", hometown: "Xi'an, Shaanxi, China",   current_location: "Singapore",       occupation: "Product Designer",  bio: "The current root user. Loves photography, tea, and collecting family stories." },
    { key: "person_002", name: "Li Qiang",     nickname: "Qiang",   birth_date: "1975-03-18", hometown: "Xi'an, Shaanxi, China",   current_location: "Xi'an, China",    occupation: "Engineer",          bio: "Quiet, practical, and known for fixing old radios and bicycles.",           linkedPersonKey: "person_002" },
    { key: "person_003", name: "Li Na",        nickname: "Na",      birth_date: "1978-11-04", hometown: "Shanghai, China",         current_location: "Xi'an, China",    occupation: "Teacher",           bio: "Warm, direct, and famous in the family for handmade dumplings.",            linkedPersonKey: "person_003" },
    { key: "person_004", name: "Li Wen",       nickname: "Wen",     birth_date: "1948-02-20", death_date: "2019-10-08", hometown: "Xi'an, Shaanxi, China",   occupation: "Railway Worker",    bio: "Worked on the railway for 38 years. Remembered as strict but reliable." },
    { key: "person_005", name: "Zhang Mei",    nickname: "Mei",     birth_date: "1950-05-06", hometown: "Suzhou, Jiangsu, China",  current_location: "Xi'an, China",    occupation: "Florist",           bio: "Loved flowers, old songs, and keeping family photos in biscuit tins." },
    { key: "person_006", name: "Chen Guoliang",nickname: "Guoliang",birth_date: "1946-09-14", death_date: "2015-01-22", hometown: "Nanjing, Jiangsu, China", occupation: "Accountant",        bio: "Kept careful notebooks and loved calligraphy." },
    { key: "person_007", name: "Wang Lian",    nickname: "Lian",    birth_date: "1952-12-01", hometown: "Shanghai, China",         current_location: "Shanghai, China", occupation: "Nurse",             bio: "Gentle but firm. The person everyone calls when they are ill." },
    { key: "person_008", name: "Li Zhongqi",                        birth_date: "1920-07-03", death_date: "1998-04-09", hometown: "Lu'an, Anhui, China",     occupation: "Factory Worker",    bio: "Moved from Anhui to Xi'an for factory work after the war." },
    { key: "person_009", name: "Sun Aihua",                         birth_date: "1923-01-11", death_date: "2001-06-21", hometown: "Lu'an, Anhui, China",     occupation: "Factory Canteen Cook", bio: "Remembered for feeding half the neighborhood during difficult years." },
    { key: "person_010", name: "Chen Mingde",                       birth_date: "1918-10-18", death_date: "1992-03-02", hometown: "Yangzhou, Jiangsu, China", occupation: "School Principal", bio: "Valued education and kept a small family library." },
    { key: "person_011", name: "Li Jun",                            birth_date: "1972-08-09", hometown: "Xi'an, Shaanxi, China",   current_location: "Chengdu, China",  occupation: "Restaurant Owner",  bio: "Dad's older brother. Loud laugh, generous host, best spicy noodles.",       linkedPersonKey: "person_011" },
    { key: "person_012", name: "Li Tao",                            birth_date: "1980-04-28", hometown: "Xi'an, Shaanxi, China",   current_location: "Shenzhen, China", occupation: "Sales Manager",     bio: "Dad's younger brother. Always traveling for work and sending local snacks.", linkedPersonKey: "person_012" },
    { key: "person_013", name: "Chen Wei",                          birth_date: "1982-02-15", hometown: "Shanghai, China",         current_location: "Hangzhou, China", occupation: "Photographer",      bio: "Mum's younger brother. Took many of the family's best photos." },
    { key: "person_014", name: "Li Chen",                           birth_date: "2001-01-07", hometown: "Chengdu, China",          current_location: "Beijing, China",  occupation: "Graduate Student",  bio: "Son of Uncle Li Jun. Studies history and asks many questions." },
    { key: "person_015", name: "Li Xiaoyu",                         birth_date: "2005-09-19", hometown: "Shenzhen, China",         current_location: "Shenzhen, China", occupation: "Student",           bio: "Daughter of Uncle Li Tao. Makes short videos about family food." },
    { key: "person_016", name: "Chen Yu",                           birth_date: "2008-06-30", hometown: "Hangzhou, China",         current_location: "Hangzhou, China", occupation: "Student",           bio: "Daughter of Uncle Chen Wei. Loves drawing family portraits." },
    { key: "person_017", name: "Li Ming",                           birth_date: "2020-08-25", hometown: "Singapore",               current_location: "Singapore",       occupation: "Child",             bio: "Loves toy trains and asking about old family photos." },
  ];

  const memberRows: MemberRow[] = memberDefs.map((m) => {
    const [firstName, lastName] = splitName(m.name);
    let linkedUserId: number | null = null;
    if (m.key === "person_001") linkedUserId = ownerUserId;
    else if (m.linkedPersonKey) linkedUserId = mockUserIdMap[m.linkedPersonKey] ?? null;

    return {
      familyId: family.id,
      firstName,
      lastName,
      nickname: m.nickname ?? null,
      birthday: m.birth_date,
      birthdayApproximate: false,
      deathDate: m.death_date ?? null,
      deathDateApproximate: false,
      hometown: m.hometown ?? null,
      currentLocation: m.current_location ?? null,
      occupation: m.occupation ?? null,
      bio: m.bio ?? null,
      linkedUserId,
      createdByUserId: ownerUserId,
    };
  });

  const insertedMembers = await db
    .insert(familyMembersTable)
    .values(memberRows)
    .returning();
  console.log(`Created ${insertedMembers.length} family members.`);

  // Build personKey → DB id map
  const personIdMap: Record<string, number> = {};
  memberDefs.forEach((def, i) => {
    personIdMap[def.key] = insertedMembers[i].id;
  });

  // ── Relationships ───────────────────────────────────────────────────────────
  const relDefs = [
    { a: "person_008", b: "person_004", type: "parent" },
    { a: "person_009", b: "person_004", type: "parent" },
    { a: "person_010", b: "person_006", type: "parent" },
    { a: "person_004", b: "person_002", type: "parent" },
    { a: "person_005", b: "person_002", type: "parent" },
    { a: "person_004", b: "person_011", type: "parent" },
    { a: "person_005", b: "person_011", type: "parent" },
    { a: "person_004", b: "person_012", type: "parent" },
    { a: "person_005", b: "person_012", type: "parent" },
    { a: "person_006", b: "person_003", type: "parent" },
    { a: "person_007", b: "person_003", type: "parent" },
    { a: "person_006", b: "person_013", type: "parent" },
    { a: "person_007", b: "person_013", type: "parent" },
    { a: "person_002", b: "person_001", type: "parent" },
    { a: "person_003", b: "person_001", type: "parent" },
    { a: "person_011", b: "person_014", type: "parent" },
    { a: "person_012", b: "person_015", type: "parent" },
    { a: "person_013", b: "person_016", type: "parent" },
    { a: "person_001", b: "person_017", type: "parent" },
    { a: "person_004", b: "person_005", type: "spouse" },
    { a: "person_006", b: "person_007", type: "spouse" },
    { a: "person_002", b: "person_003", type: "spouse" },
  ];

  await db.insert(relationshipsTable).values(
    relDefs.map((r) => ({
      familyId: family.id,
      fromMemberId: personIdMap[r.a],
      toMemberId: personIdMap[r.b],
      type: r.type,
    })),
  );
  console.log(`Created ${relDefs.length} relationships.`);

  // ── Memories ────────────────────────────────────────────────────────────────
  const memDefs = [
    {
      title: "Grandma in her garden",
      content: "She loved her roses. Every morning she watered them before breakfast.",
      type: "photo",
      visibility: "family",
      source: "first_hand",
      confidence: "certain",
      date: "2010-05-03",
      location: "Suzhou, China",
      tags: ["flowers", "garden", "childhood"],
      relatedPeople: ["person_001", "person_005"],
    },
    {
      title: "Railway winter story",
      content: "Mum said Grandpa repaired trains in winter with frozen hands and never complained.",
      type: "story",
      visibility: "family",
      source: "second_hand",
      confidence: "approximate",
      date: "1986",
      dateApproximate: true,
      location: "Xi'an Railway Station",
      tags: ["work", "railway", "family_story"],
      relatedPeople: ["person_004", "person_002"],
    },
    {
      title: "Private hospital memory",
      content: "I held Grandma's hand before surgery. She told me not to worry.",
      type: "story",
      visibility: "private",
      source: "first_hand",
      confidence: "certain",
      date: "2018-09-12",
      location: "Xi'an, China",
      tags: ["private", "hospital", "emotional"],
      relatedPeople: ["person_001", "person_005"],
    },
    {
      title: "Spring Festival dumplings",
      content: "Every Spring Festival, the whole family gathered at Mum's apartment for dumplings.",
      type: "photo",
      visibility: "family",
      source: "first_hand",
      confidence: "certain",
      date: "2012-02-10",
      location: "Shanghai, China",
      tags: ["festival", "food", "family"],
      relatedPeople: ["person_003", "person_001", "person_014", "person_015", "person_016"],
    },
    {
      title: "Uncle Jun's spicy noodles",
      content: "Uncle Jun always said you could judge a person by how much chilli they put in noodles.",
      type: "story",
      visibility: "family",
      source: "first_hand",
      confidence: "approximate",
      date: "2016",
      dateApproximate: true,
      location: "Chengdu, China",
      tags: ["food", "uncle", "humor"],
      relatedPeople: ["person_011", "person_014"],
    },
    {
      title: "The family photographer",
      content: "Uncle Wei took most of the photos at weddings, birthdays, and family trips.",
      type: "fact",
      visibility: "family",
      source: "second_hand",
      confidence: "certain",
      date: "2009",
      dateApproximate: true,
      location: "Hangzhou, China",
      tags: ["photography", "family_archive"],
      relatedPeople: ["person_013", "person_016"],
    },
  ];

  await db.insert(memoriesTable).values(
    memDefs.map((m) => ({
      familyId: family.id,
      title: m.title,
      content: m.content,
      type: m.type,
      visibility: m.visibility,
      source: m.source,
      confidence: m.confidence,
      date: m.date ?? null,
      dateApproximate: m.dateApproximate ?? false,
      location: m.location ?? null,
      tags: m.tags,
      relatedMemberIds: m.relatedPeople.map((p) => personIdMap[p]).filter(Boolean),
      mediaUrls: [],
      createdByUserId: ownerUserId,
    })),
  );
  console.log(`Created ${memDefs.length} memories.`);

  console.log("\nSeed complete!");
  console.log(`  Family ID  : ${family.id}`);
  console.log(`  Owner ID   : ${ownerUserId}`);
  console.log(`  Members    : ${insertedMembers.length}`);
  console.log(`  Rels       : ${relDefs.length}`);
  console.log(`  Memories   : ${memDefs.length}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
