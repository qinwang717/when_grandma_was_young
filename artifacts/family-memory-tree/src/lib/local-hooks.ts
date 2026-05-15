// local-hooks.ts — React hooks backed by IndexedDB (Dexie) replacing API hooks
// All hook names match the old @workspace/api-client-react exports so pages
// only need their import path changed.

import { useLiveQuery } from "dexie-react-hooks";
import { useState, useCallback } from "react";
import { db } from "./local-db";
import type { LocalFamily, LocalFamilyMember, LocalRelationship, LocalMemory } from "./local-db";

// ── Local "me" user — no auth needed ─────────────────────────────────────────
const LOCAL_ME = { id: 1, firstName: "Me", lastName: "" };

// ── useListFamilies ───────────────────────────────────────────────────────────
export function useListFamilies() {
  const data = useLiveQuery<Array<LocalFamily & { myRole: "owner" }>>(
    () => db.families.toArray().then((fams) => fams.map((f) => ({ ...f, myRole: "owner" as const }))),
    [],
  );
  return { data, isLoading: data === undefined, isError: false, refetch: async () => {} };
}

export function useCreateFamily() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async ({ data }: { data: { name: string; description?: string } }) => {
      setIsPending(true);
      try {
        const id = (await db.families.add({
          name: data.name,
          description: data.description ?? null,
          createdAt: new Date().toISOString(),
        } as Omit<LocalFamily, "id">)) as number;
        return { id, name: data.name, description: data.description, createdAt: new Date().toISOString(), myRole: "owner" };
      } finally {
        setIsPending(false);
      }
    },
    [],
  );
  return { mutateAsync, isPending };
}

// ── useListFamilyMembers ──────────────────────────────────────────────────────
export function useListFamilyMembers(familyId: number, _options?: unknown) {
  const data = useLiveQuery<LocalFamilyMember[]>(
    async () => {
      if (!familyId) return [];
      return db.familyMembers.where("familyId").equals(familyId).toArray();
    },
    [familyId],
  );
  return { data: data ?? [], isLoading: data === undefined, isError: false };
}

export function useGetFamilyMember(
  _familyId: number,
  memberId: number,
  _options?: unknown,
) {
  const data = useLiveQuery<LocalFamilyMember | undefined>(
    async () => {
      if (!memberId) return undefined;
      return db.familyMembers.get(memberId);
    },
    [memberId],
  );
  return { data, isLoading: data === undefined, isError: false };
}

export function useCreateFamilyMember() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async ({
      familyId,
      data,
    }: {
      familyId: number;
      data: Partial<Omit<LocalFamilyMember, "id" | "familyId">> & {
        firstName: string;
        lastName: string;
      };
    }) => {
      setIsPending(true);
      try {
        const id = (await db.familyMembers.add({
          familyId,
          ...data,
        } as Omit<LocalFamilyMember, "id">)) as number;
        return { id, familyId, ...data };
      } finally {
        setIsPending(false);
      }
    },
    [],
  );
  return { mutateAsync, isPending };
}

export function usePatchFamilyMember() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async ({
      familyId: _familyId,
      memberId,
      data,
    }: {
      familyId: number;
      memberId: number;
      data: Partial<Omit<LocalFamilyMember, "id" | "familyId">>;
    }) => {
      setIsPending(true);
      try {
        await db.familyMembers.update(memberId, data);
      } finally {
        setIsPending(false);
      }
    },
    [],
  );
  return { mutateAsync, isPending };
}

// ── useListRelationships ──────────────────────────────────────────────────────
export function useListRelationships(familyId: number, _options?: unknown) {
  const data = useLiveQuery<LocalRelationship[]>(
    async () => {
      if (!familyId) return [];
      return db.relationships.where("familyId").equals(familyId).toArray();
    },
    [familyId],
  );
  return { data: data ?? [], isLoading: data === undefined, isError: false };
}


export function useCreateRelationship() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async ({
      familyId,
      data,
    }: {
      familyId: number;
      data: Omit<LocalRelationship, "id" | "familyId">;
    }) => {
      setIsPending(true);
      try {
        const id = (await db.relationships.add({
          familyId,
          ...data,
        } as Omit<LocalRelationship, "id">)) as number;
        return { id, familyId, ...data };
      } finally {
        setIsPending(false);
      }
    },
    [],
  );
  return { mutateAsync, isPending };
}

// ── useGetMe — constant local user, no auth ───────────────────────────────────
export function useGetMe() {
  return { data: LOCAL_ME, isLoading: false, isError: false };
}

// ── useListMemories ───────────────────────────────────────────────────────────
export function useListMemories(familyId: number, _options?: unknown) {
  const data = useLiveQuery<LocalMemory[]>(
    async () => {
      if (!familyId) return [];
      const ms = await db.memories.where("familyId").equals(familyId).toArray();
      return [...ms].reverse();
    },
    [familyId],
  );
  return { data: data ?? [], isLoading: data === undefined, isError: false };
}

export function useGetMemory(
  _familyId: number,
  memoryId: number,
  _options?: unknown,
) {
  const data = useLiveQuery<LocalMemory | undefined>(
    async () => {
      if (!memoryId) return undefined;
      return db.memories.get(memoryId);
    },
    [memoryId],
  );
  return { data, isLoading: data === undefined, isError: false };
}

export function useListMemberMemories(
  familyId: number,
  memberId: number,
  _options?: unknown,
) {
  const data = useLiveQuery<LocalMemory[]>(
    async () => {
      if (!familyId || !memberId) return [];
      return db.memories
        .where("familyId")
        .equals(familyId)
        .filter((m) => !!m.relatedMemberIds?.includes(memberId))
        .toArray();
    },
    [familyId, memberId],
  );
  return { data: data ?? [], isLoading: data === undefined, isError: false };
}

export function useCreateMemory() {
  const [isPending, setIsPending] = useState(false);
  const mutateAsync = useCallback(
    async ({
      familyId,
      data,
    }: {
      familyId: number;
      data: Partial<Omit<LocalMemory, "id" | "familyId" | "createdAt">> & {
        title: string;
        type: string;
        visibility: string;
        source: string;
        confidence: string;
      };
    }) => {
      setIsPending(true);
      try {
        let createdByName = "Me";
        const setting = await db.settings.get("myMemberId");
        if (setting) {
          const me = await db.familyMembers.get(parseInt(setting.value));
          if (me) createdByName = `${me.firstName} ${me.lastName}`.trim() || "Me";
        }
        await db.memories.add({
          familyId,
          title: data.title,
          content: data.content ?? null,
          type: data.type,
          visibility: data.visibility,
          source: data.source,
          confidence: data.confidence,
          date: data.date ?? null,
          location: data.location ?? null,
          createdAt: new Date().toISOString(),
          createdByName,
          mediaUrls: data.mediaUrls ?? [],
          relatedMemberIds: data.relatedMemberIds ?? [],
          tags: data.tags ?? [],
        } as Omit<LocalMemory, "id">);
      } finally {
        setIsPending(false);
      }
    },
    [],
  );
  return { mutateAsync, isPending };
}

// ── useGetFamilyStats ─────────────────────────────────────────────────────────
export function useGetFamilyStats(familyId: number, _options?: unknown) {
  const data = useLiveQuery<{ memberCount: number; memoryCount: number; relationshipCount: number } | undefined>(
    async () => {
      if (!familyId) return undefined;
      const [memberCount, memoryCount, relationshipCount] = await Promise.all([
        db.familyMembers.where("familyId").equals(familyId).count(),
        db.memories.where("familyId").equals(familyId).count(),
        db.relationships.where("familyId").equals(familyId).count(),
      ]);
      return { memberCount, memoryCount, relationshipCount };
    },
    [familyId],
  );
  return { data, isLoading: data === undefined, isError: false };
}

// ── Local search — replaces server-side useSearchFamily ──────────────────────
export function useLocalSearch(familyId: number, q: string) {
  const data = useLiveQuery<{ members: LocalFamilyMember[]; memories: LocalMemory[] }>(
    async () => {
      if (!familyId || !q.trim()) {
        return { members: [], memories: [] };
      }
      const lower = q.toLowerCase();
      const [allMembers, allMemories] = await Promise.all([
        db.familyMembers.where("familyId").equals(familyId).toArray(),
        db.memories.where("familyId").equals(familyId).toArray(),
      ]);
      return {
        members: allMembers.filter((m) =>
          `${m.firstName} ${m.lastName} ${m.nickname ?? ""} ${m.bio ?? ""}`
            .toLowerCase()
            .includes(lower),
        ),
        memories: allMemories.filter((m) =>
          `${m.title} ${m.content ?? ""} ${m.tags?.join(" ") ?? ""}`
            .toLowerCase()
            .includes(lower),
        ),
      };
    },
    [familyId, q],
  );
  return { data, isLoading: data === undefined };
}

// ── Stubs — cloud-only features not applicable in offline mode ────────────────
export function useListFamilyUserRoles(_familyId: number, _options?: unknown) {
  return { data: [] as never[], isLoading: false, isError: false, refetch: async () => {} };
}
export function useUpdateFamilyUserRole() {
  return { mutateAsync: async () => {}, isPending: false };
}
export function useListInvites(_familyId: number, _options?: unknown) {
  return { data: [] as never[], isLoading: false, isError: false, refetch: async () => {} };
}
export function useCreateInvite() {
  return { mutateAsync: async () => {}, isPending: false };
}
export function useRevokeInvite() {
  return { mutateAsync: async () => {}, isPending: false };
}
