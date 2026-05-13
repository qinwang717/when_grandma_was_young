import { db } from "@workspace/db";
import {
  usersTable,
  familiesTable,
  familyUserRolesTable,
  familyMembersTable,
  relationshipsTable,
  memoriesTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding mock data from Li Family Archive JSON...");

  // Clear existing data (order matters for FK deps)
  await db.delete(memoriesTable);
  await db.delete(relationshipsTable);
  await db.delete(familyMembersTable);
  await db.delete(familyUserRolesTable);
  await db.delete(familiesTable);

  // Keep real users but also ensure we have our mock secondary user
  const existingUsers = await db.select().from(usersTable);
  console.log(`Found ${existingUsers.length} existing real user(s).`);

  // Upsert mock secondary user (Li Na – admin)
  let secondaryUserId: number;
  const existingSecondary = existingUsers.find(
    (u) => u.clerkId === "mock_user_002",
  );
  if (existingSecondary) {
    secondaryUserId = existingSecondary.id;
  } else {
    const [inserted] = await db
      .insert(usersTable)
      .values({
        clerkId: "mock_user_002",
        email: "mom@example.com",
        name: "Li Na",
        avatarUrl: null,
      })
      .returning({ id: usersTable.id });
    secondaryUserId = inserted.id;
    console.log(`Created mock user Li Na (id ${secondaryUserId})`);
  }

  // Determine the primary owner — use the first real Clerk user if one exists,
  // otherwise create a mock placeholder for Li Hua.
  let ownerUserId: number;
  const realUser = existingUsers.find((u) => !u.clerkId.startsWith("mock_"));
  if (realUser) {
    ownerUserId = realUser.id;
    console.log(
      `Using existing real user "${realUser.name}" (id ${ownerUserId}) as archive owner.`,
    );
  } else {
    const existingMock = existingUsers.find(
      (u) => u.clerkId === "mock_user_001",
    );
    if (existingMock) {
      ownerUserId = existingMock.id;
    } else {
      const [inserted] = await db
        .insert(usersTable)
        .values({
          clerkId: "mock_user_001",
          email: "lihua@example.com",
          name: "Li Hua",
          avatarUrl: null,
        })
        .returning({ id: usersTable.id });
      ownerUserId = inserted.id;
      console.log(`Created mock user Li Hua (id ${ownerUserId})`);
    }
  }

  // Create family
  const [family] = await db
    .insert(familiesTable)
    .values({
      name: "Li Family Archive",
      description: "A cherished record of the Li family's history and memories.",
      ownerId: ownerUserId,
    })
    .returning();
  console.log(`Created family "${family.name}" (id ${family.id})`);

  // Assign roles
  await db.insert(familyUserRolesTable).values([
    { familyId: family.id, userId: ownerUserId, role: "owner" },
    { familyId: family.id, userId: secondaryUserId, role: "admin" },
  ]);
  console.log("Assigned owner + admin roles.");

  // Create family members — split "Li Hua" into firstName/lastName
  const memberRows = [
    {
      familyId: family.id,
      firstName: "Li",
      lastName: "Hua",
      nickname: "Hua",
      birthday: "1998-01-01",
      birthdayApproximate: true,
      hometown: "Xi'an, China",
      occupation: "Designer",
      bio: "Loves photography, tea, and preserving family stories.",
      linkedUserId: ownerUserId,
      createdByUserId: ownerUserId,
    },
    {
      familyId: family.id,
      firstName: "Li",
      lastName: "Qiang",
      nickname: null,
      birthday: "1975-01-01",
      birthdayApproximate: true,
      hometown: "Xi'an, China",
      occupation: "Engineer",
      bio: "Quiet but dependable. Loves fixing old radios.",
      linkedUserId: null,
      createdByUserId: ownerUserId,
    },
  ];

  const insertedMembers = await db
    .insert(familyMembersTable)
    .values(memberRows)
    .returning();
  console.log(`Created ${insertedMembers.length} family members.`);

  // member_001 = Li Hua, member_002 = Li Qiang (father)
  const liHuaId = insertedMembers[0].id;
  const liQiangId = insertedMembers[1].id;

  // Create relationship: Li Qiang is parent of Li Hua
  await db.insert(relationshipsTable).values({
    familyId: family.id,
    fromMemberId: liQiangId,
    toMemberId: liHuaId,
    type: "parent",
  });
  console.log("Created parent relationship.");

  // Create memory
  await db.insert(memoriesTable).values({
    familyId: family.id,
    title: "Spring Festival at Grandma's Home",
    content:
      "Every Spring Festival, the whole family would gather together. The smell of dumplings filled the air, and grandma would teach us the old folding technique she learned from her own mother.",
    type: "story",
    visibility: "family",
    source: "first_hand",
    confidence: "certain",
    date: "2012-02-10",
    location: "Shanghai",
    tags: ["festival", "family", "food"],
    relatedMemberIds: [liHuaId],
    mediaUrls: [],
    createdByUserId: ownerUserId,
  });
  console.log("Created memory.");

  console.log("\nSeed complete!");
  console.log(`  Family ID : ${family.id}`);
  console.log(`  Owner user ID : ${ownerUserId}`);
  console.log(`  Li Hua member ID : ${liHuaId}`);
  console.log(`  Li Qiang member ID : ${liQiangId}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
