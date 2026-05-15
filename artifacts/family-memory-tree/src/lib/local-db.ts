// local-db.ts — IndexedDB persistence via Dexie (offline-first)
// TODO: Future — add encrypted sync to cloud when online

import Dexie, { type EntityTable } from "dexie";

// ── Stored types (id is always present when read from DB) ─────────────────────

export interface LocalFamily {
  id: number;
  name: string;
  description?: string | null;
  createdAt: string;
}

export interface LocalFamilyMember {
  id: number;
  familyId: number;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  birthday?: string | null;
  lunarBirthday?: string | null;
  deathDate?: string | null;
  hometown?: string | null;
  currentLocation?: string | null;
  occupation?: string | null;
  languages?: string | null;
  bio?: string | null;
  profilePhotoUrl?: string | null;
  linkedUserId?: number | null;
  relationToCurrentPOV?: string | null;
  relationToSelectedMember?: string | null;
  selectedExistingMemberId?: number | null;
  genderIdentity?: string | null;
  alternativeNames?: string[];
  placeOfBirth?: string | null;
  placeOfResidency?: string | null;
  migrationRoute?: string | null;
  education?: string | null;
  importantLifeEra?: string | null;
  povSpecificNickname?: string | null;
  familyTitle?: string | null;
  relationshipNotes?: string | null;
  archiveTags?: string[];
  isPrivateSensitive?: boolean;
  birthdayApproximate?: boolean;
  deathDateApproximate?: boolean;
}

export interface LocalRelationship {
  id: number;
  familyId: number;
  fromMemberId: number;
  toMemberId: number;
  type: string;
}

export interface LocalMemory {
  id: number;
  familyId: number;
  title: string;
  content?: string | null;
  type: string;        // fact | story | quote | photo | audio_note | second_hand_story
  visibility: string;  // private | shared | family
  source: string;      // first_hand | heard_from | unsure
  confidence: string;  // certain | likely | unsure
  date?: string | null;
  location?: string | null;
  createdAt: string;
  createdByName?: string | null;
  mediaUrls?: string[];
  relatedMemberIds?: number[];
  tags?: string[];
}

export interface LocalSetting {
  key: string;
  value: string;
}

// ── Database class ────────────────────────────────────────────────────────────

class FamilyMemoryDB extends Dexie {
  families!: EntityTable<LocalFamily, "id">;
  familyMembers!: EntityTable<LocalFamilyMember, "id">;
  relationships!: EntityTable<LocalRelationship, "id">;
  memories!: EntityTable<LocalMemory, "id">;
  settings!: Dexie.Table<LocalSetting, string>;

  constructor() {
    super("FamilyMemoryTree");
    this.version(1).stores({
      families:      "++id",
      familyMembers: "++id, familyId",
      relationships: "++id, familyId",
      memories:      "++id, familyId",
      settings:      "key",
    });
  }
}

export const db = new FamilyMemoryDB();
