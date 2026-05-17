import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import {
  useListFamilies,
  useListFamilyMembers,
  useListRelationships,
  useCreateFamilyMember,
  useCreateRelationship,
  useCreateMemory,
  useGetMe,
  useListMemberMemories,
} from "@/lib/local-hooks";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart, Settings, Plus, Minus, Crosshair, ChevronLeft, X, UserPlus } from "lucide-react";
import { useTreeNav } from "@/lib/tree-nav-context";
import { AddMemberFlow, type FamilyMemberDraft } from "@/components/family/AddMemberFlow";

// ── Types ─────────────────────────────────────────────────────────────────────
type Member = {
  id: number;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  birthday?: string | null;
  lunarBirthday?: string | null;
  deathDate?: string | null;
  hometown?: string | null;
  occupation?: string | null;
  languages?: string | null;
  bio?: string | null;
  profilePhotoUrl?: string | null;
  linkedUserId?: number | null;
};
type Rel = { id: number; fromMemberId: number; toMemberId: number; type: string };
type RelationshipKind = "parent" | "child" | "spouse" | "other";
interface LayoutNode {
  member: Member;
  col: number;
  gen: number;
  x: number;
  y: number;
  isMe: boolean;
}
interface LayoutEdge { fromId: number; toId: number; type: "parent" | "spouse" }

// ── Helpers ───────────────────────────────────────────────────────────────────
const getYear = (d?: string | null) => (d ? d.slice(0, 4) : null);
const formatYears = (m: Member) => {
  const b = getYear(m.birthday);
  const d = getYear(m.deathDate);
  return b ? (d ? `${b} – ${d}` : `${b} –`) : "";
};
const fullName = (m: Member) => `${m.firstName} ${m.lastName}`.trim();
const initials = (m: Member) => `${m.firstName?.[0] ?? ""}${m.lastName?.[0] ?? ""}`.toUpperCase();
const bYear = (m: Member | undefined) => m?.birthday ? parseInt(m.birthday.slice(0, 4)) : 9999;

// ── Layout constants ──────────────────────────────────────────────────────────
const FOCUS_ZOOM_LEVEL = 1.3;
const COL_W = 120;
const ROW_H = 210;
const NODE_R = 38;
const ME_COL = 4;
const PADDING = 60;

// ── Layout engine ─────────────────────────────────────────────────────────────
function buildLayout(perspectiveId: number, selfId: number, members: Member[], rels: Rel[]) {
  const byId = new Map(members.map((m) => [m.id, m]));

  // BFS from perspective → assign generations
  const genMap = new Map<number, number>();
  genMap.set(perspectiveId, 0);
  const bq: { id: number; gen: number }[] = [{ id: perspectiveId, gen: 0 }];
  const vis = new Set([perspectiveId]);
  while (bq.length) {
    const { id, gen } = bq.shift()!;
    for (const r of rels) {
      if (r.type === "parent" && r.toMemberId === id && !vis.has(r.fromMemberId)) {
        vis.add(r.fromMemberId); genMap.set(r.fromMemberId, gen + 1);
        bq.push({ id: r.fromMemberId, gen: gen + 1 });
      }
      if (r.type === "parent" && r.fromMemberId === id && !vis.has(r.toMemberId)) {
        vis.add(r.toMemberId); genMap.set(r.toMemberId, gen - 1);
        bq.push({ id: r.toMemberId, gen: gen - 1 });
      }
    }
  }
  for (const r of rels.filter((r) => r.type === "spouse")) {
    if (genMap.has(r.fromMemberId) && !genMap.has(r.toMemberId))
      genMap.set(r.toMemberId, genMap.get(r.fromMemberId)!);
    else if (genMap.has(r.toMemberId) && !genMap.has(r.fromMemberId))
      genMap.set(r.fromMemberId, genMap.get(r.toMemberId)!);
  }

  const maxGen = members.reduce((m, mem) => Math.max(m, genMap.get(mem.id) ?? 0), 0);
  const minGen = members.reduce((m, mem) => Math.min(m, genMap.get(mem.id) ?? 0), 0);

  const spouseOf = (id: number) => {
    const r = rels.find((r) => r.type === "spouse" && (r.fromMemberId === id || r.toMemberId === id));
    return r ? (r.fromMemberId === id ? r.toMemberId : r.fromMemberId) : undefined;
  };
  const childrenOf = (id: number) =>
    rels.filter((r) => r.type === "parent" && r.fromMemberId === id).map((r) => r.toMemberId);
  const parentsOf = (id: number) =>
    rels.filter((r) => r.type === "parent" && r.toMemberId === id).map((r) => r.fromMemberId);
  const coupleChildren = (id: number) => {
    const sp = spouseOf(id);
    return sp ? [...new Set([...childrenOf(id), ...childrenOf(sp)])] : childrenOf(id);
  };

  // Column assignment
  const colMap = new Map<number, number>();
  colMap.set(perspectiveId, ME_COL);

  // Place perspective node's spouse immediately next to them
  const perspSpouseId = spouseOf(perspectiveId);
  if (perspSpouseId && genMap.has(perspSpouseId)) {
    colMap.set(perspSpouseId, ME_COL + 1);
  }

  // Perspective member's children (via couple)
  const perspChildren = coupleChildren(perspectiveId).filter((id) => genMap.has(id))
    .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)));
  perspChildren.forEach((cid, i) => {
    colMap.set(cid, ME_COL + (i - (perspChildren.length - 1) / 2) * 2);
  });

  // Parents (father = earlier birth year → left)
  const perspParents = parentsOf(perspectiveId).filter((id) => genMap.has(id))
    .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)));
  const fatherId = perspParents[0];
  const motherId = perspParents[1];
  if (fatherId && !colMap.has(fatherId)) colMap.set(fatherId, ME_COL - 1);
  if (motherId && !colMap.has(motherId)) colMap.set(motherId, ME_COL + 2);

  // Paternal uncles — youngest closest to father
  if (fatherId) {
    const uncles = [...new Set(
      parentsOf(fatherId).filter((id) => genMap.has(id))
        .flatMap((gp) => coupleChildren(gp).filter((id) => id !== fatherId && !colMap.has(id) && genMap.has(id)))
    )].sort((a, b) => bYear(byId.get(b)) - bYear(byId.get(a)));
    uncles.forEach((uid, i) => {
      const col = (colMap.get(fatherId)!) - (i + 1);
      colMap.set(uid, col);
      coupleChildren(uid).filter((id) => !colMap.has(id) && genMap.has(id))
        .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)))
        .forEach((cid, j) => colMap.set(cid, col + j));
    });
  }

  // Maternal uncles — oldest closest to mother
  if (motherId) {
    const uncles = [...new Set(
      parentsOf(motherId).filter((id) => genMap.has(id))
        .flatMap((gp) => coupleChildren(gp).filter((id) => id !== motherId && !colMap.has(id) && genMap.has(id)))
    )].sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)));
    uncles.forEach((uid, i) => {
      const col = (colMap.get(motherId)!) + (i + 1);
      colMap.set(uid, col);
      coupleChildren(uid).filter((id) => !colMap.has(id) && genMap.has(id))
        .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)))
        .forEach((cid, j) => colMap.set(cid, col + j));
    });
  }

  // ── Collision-free helpers ───────────────────────────────────────────────
  // Returns the lowest number ≥ start that is NOT already a raw column value.
  // Raw cols can be fractional (e.g. 1.5), so we step by 1 each time.
  const freeRaw = (start: number): number => {
    const used = new Set(colMap.values());
    let c = start;
    while (used.has(c)) c += 1;
    return c;
  };
  // Find a free pair (leftRaw, leftRaw+1) starting search from `ideal`.
  const freePair = (ideal: number): [number, number] => {
    const used = new Set(colMap.values());
    let left = ideal;
    while (used.has(left) || used.has(left + 1)) left += 1;
    return [left, left + 1];
  };

  // Ancestors at gen ≥ 1: position above their placed children.
  // Iterate from gen=1 so in-law parents are caught before pass 1.
  for (let gen = 1; gen <= maxGen; gen++) {
    const genMembers = members.filter((m) => genMap.get(m.id) === gen && !colMap.has(m.id));
    for (const m of genMembers) {
      if (colMap.has(m.id)) continue;
      const kids = coupleChildren(m.id).filter((k) => colMap.has(k));
      if (!kids.length) continue;
      const midX = kids.reduce((s, k) => s + colMap.get(k)!, 0) / kids.length;
      const sp = spouseOf(m.id);
      if (sp && !colMap.has(sp)) {
        // Place couple at the first collision-free pair near midX - 0.5
        const [l, r] = freePair(midX - 0.5);
        colMap.set(m.id, l);
        colMap.set(sp, r);
      } else if (sp && colMap.has(sp)) {
        // Spouse is already placed — put this member next to them
        colMap.set(m.id, freeRaw(colMap.get(sp)! + 1));
      } else {
        // No spouse — nearest free slot to midX
        colMap.set(m.id, freeRaw(midX));
      }
    }
  }

  // Pass 1: place remaining members whose spouse is now placed (next free col beside them)
  let anyPlaced = true;
  while (anyPlaced) {
    anyPlaced = false;
    for (const [id] of genMap.entries()) {
      if (colMap.has(id)) continue;
      const sp = spouseOf(id);
      if (sp && colMap.has(sp)) {
        colMap.set(id, freeRaw(colMap.get(sp)! + 1));
        anyPlaced = true;
      }
    }
  }

  // Pass 2: any truly isolated members → far right, placed as couples where possible
  for (const [id] of genMap.entries()) {
    if (colMap.has(id)) continue;
    const sp = spouseOf(id);
    const rightmost = Math.max(...colMap.values(), ME_COL);
    if (sp && !colMap.has(sp)) {
      const [l, r] = freePair(rightmost + 1);
      colMap.set(id, l);
      colMap.set(sp, r);
    } else {
      colMap.set(id, freeRaw(rightmost + 1));
    }
  }

  // Normalize columns
  const allRawCols = [...colMap.values()].sort((a, b) => a - b);
  const uniqueSorted = [...new Set(allRawCols)];
  const colIndex = new Map(uniqueSorted.map((c, i) => [c, i]));
  const normCol = (raw: number) => colIndex.get(raw) ?? 0;

  const totalCols = uniqueSorted.length;
  const genToY = (gen: number) => (maxGen - gen) * ROW_H + NODE_R + PADDING;

  const treeW = totalCols * COL_W + PADDING * 2;
  const treeH = (maxGen - minGen + 1) * ROW_H + NODE_R * 2 + PADDING * 2;

  const nodes: LayoutNode[] = [];
  for (const [id, gen] of genMap.entries()) {
    const member = byId.get(id);
    if (!member) continue;
    const col = normCol(colMap.get(id) ?? ME_COL);
    nodes.push({
      member, col, gen,
      x: PADDING + col * COL_W + COL_W / 2,
      y: genToY(gen),
      // isMe: true when this node is the perspective center
      isMe: id === perspectiveId,
    });
  }

  const edges: LayoutEdge[] = rels
    .filter((r) => genMap.has(r.fromMemberId) && genMap.has(r.toMemberId))
    .map((r) => ({ fromId: r.fromMemberId, toId: r.toMemberId, type: r.type as "parent" | "spouse" }));

  // Is the actual logged-in user visible somewhere?
  const selfNode = nodes.find((n) => n.member.id === selfId);

  return { nodes, edges, treeW, treeH, maxGen, minGen, selfNode };
}

// ── SVG Connection lines ───────────────────────────────────────────────────────
function TreeEdges({ edges, nodeMap }: { edges: LayoutEdge[]; nodeMap: Map<number, LayoutNode> }) {
  const childGroups = new Map<number, number[]>();
  for (const e of edges.filter((e) => e.type === "parent")) {
    if (!childGroups.has(e.toId)) childGroups.set(e.toId, []);
    childGroups.get(e.toId)!.push(e.fromId);
  }
  return (
    <g>
      {[...childGroups.entries()].map(([childId, parentIds]) => {
        const child = nodeMap.get(childId);
        if (!child) return null;
        const parents = parentIds.map((id) => nodeMap.get(id)).filter(Boolean) as LayoutNode[];
        if (!parents.length) return null;
        const midX = parents.reduce((s, p) => s + p.x, 0) / parents.length;
        const parentsBottomY = parents.reduce((s, p) => s + p.y, 0) / parents.length + NODE_R + 14;
        const childTopY = child.y - NODE_R - 2;
        const elbowY = (parentsBottomY + childTopY) / 2;
        return (
          <g key={`edge-${childId}`}>
            {parents.length > 1 && parents.map((p) => (
              <line key={p.member.id} x1={p.x} y1={p.y + NODE_R + 2} x2={p.x} y2={parentsBottomY - 12}
                stroke="#D4C4A8" strokeWidth={1.5} />
            ))}
            <path
              d={`M ${midX} ${parentsBottomY} L ${midX} ${elbowY} L ${child.x} ${elbowY} L ${child.x} ${childTopY}`}
              fill="none" stroke="#D4C4A8" strokeWidth={1.5}
            />
          </g>
        );
      })}
    </g>
  );
}

function SpouseLines({ edges, nodeMap }: { edges: LayoutEdge[]; nodeMap: Map<number, LayoutNode> }) {
  const seen = new Set<string>();
  return (
    <g>
      {edges.filter((e) => e.type === "spouse").map((e) => {
        const key = [e.fromId, e.toId].sort().join("-");
        if (seen.has(key)) return null;
        seen.add(key);
        const a = nodeMap.get(e.fromId);
        const b = nodeMap.get(e.toId);
        if (!a || !b) return null;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const x1 = Math.min(a.x, b.x) + NODE_R + 4;
        const x2 = Math.max(a.x, b.x) - NODE_R - 4;
        return (
          <g key={`spouse-${key}`}>
            <line x1={x1} y1={my} x2={x2} y2={my} stroke="#F0BDB4" strokeWidth={1.5} strokeDasharray="3,2" />
            <text x={mx} y={my + 5} textAnchor="middle" fontSize={12} fill="#E07060">♥</text>
          </g>
        );
      })}
    </g>
  );
}

// ── Relationship label ────────────────────────────────────────────────────────
function getRelationTitle(
  node: LayoutNode,
  perspectiveId: number,
  nodeMap: Map<number, LayoutNode>,
  rels: Rel[],
): { title: string; nickname?: string } {
  const { member } = node;
  const nickname = member.nickname ?? undefined;
  if (member.id === perspectiveId) return { title: "你", nickname };
  const gen = node.gen;
  const isSpouse = rels.some(
    (r) => r.type === "spouse" &&
      ((r.fromMemberId === member.id && r.toMemberId === perspectiveId) ||
       (r.fromMemberId === perspectiveId && r.toMemberId === member.id)),
  );
  let title: string;
  if (isSpouse) title = "伴侣";
  else if (gen === 1) title = "父母";
  else if (gen === 2) title = "祖辈";
  else if (gen === 3) title = "曾祖辈";
  else if (gen > 3) title = `上${gen - 1}代祖辈`;
  else if (gen === -1) title = "子女";
  else if (gen === -2) title = "孙辈";
  else if (gen === -3) title = "曾孙辈";
  else if (gen < -3) title = `下${Math.abs(gen) - 1}代后辈`;
  else title = "亲属";
  return { title, nickname };
}

// Convenience wrapper for the profile card (returns a plain string)
function getRelationLabel(
  memberId: number,
  perspectiveId: number,
  nodeMap: Map<number, LayoutNode>,
  rels: Rel[],
): string {
  if (memberId === perspectiveId) return "正在查看";
  const node = nodeMap.get(memberId);
  if (!node) return "";
  const { title } = getRelationTitle(node, perspectiveId, nodeMap, rels);
  return title;
}

// ── Member profile card ───────────────────────────────────────────────────────
function MemberProfileCard({
  member,
  perspectiveId,
  familyId,
  nodeMap,
  rels,
  onSwitchPerspective,
  onAddMember,
  onViewProfile,
  onEditProfile,
  onDismiss,
  show,
  anchor,
}: {
  member: Member | null;
  perspectiveId: number;
  familyId: number;
  nodeMap: Map<number, LayoutNode>;
  rels: Rel[];
  onSwitchPerspective: (id: number) => void;
  onAddMember: (id: number) => void;
  onViewProfile: (id: number) => void;
  onEditProfile: (id: number) => void;
  onDismiss: () => void;
  show: boolean;
  anchor: { x: number; y: number } | null;
}) {
  const { data: memories } = useListMemberMemories(
    familyId,
    member?.id ?? 0,
    { query: { enabled: show && !!member && !!familyId, queryKey: ["memberMemories", familyId, member?.id] } },
  );

  if (!member || !show || !anchor) return null;

  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 390;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 720;
  const popoverWidth = Math.min(viewportWidth * 0.92, 380);
  const popoverLeft = Math.max(
    popoverWidth / 2 + 12,
    Math.min(anchor.x, viewportWidth - popoverWidth / 2 - 12),
  );
  const popoverTop = Math.max(8, anchor.y);
  const popoverMaxHeight = Math.max(220, viewportHeight - popoverTop - 12);
  const arrowLeft = Math.max(
    28,
    Math.min(popoverWidth - 28, anchor.x - (popoverLeft - popoverWidth / 2)),
  );

  const isPerspectiveCenter = member.id === perspectiveId;
  const relationLabel = getRelationLabel(member.id, perspectiveId, nodeMap, rels);

  // Build info rows — only include rows with actual data
  const birthdayParts = [
    member.lunarBirthday ? `农历：${member.lunarBirthday}` : null,
    member.birthday ? `公历：${member.birthday.slice(0, 10)}` : null,
  ].filter(Boolean).join("  ·  ");

  type InfoRow = { label: string; value: string };
  const infoRows: InfoRow[] = [
    { label: "姓名（正式）", value: fullName(member) },
    member.nickname ? { label: "常用称呼", value: member.nickname } : null,
    relationLabel ? { label: "关系", value: relationLabel } : null,
    birthdayParts ? { label: "生日", value: birthdayParts } : null,
    member.hometown ? { label: "出生地", value: member.hometown } : null,
    member.languages ? { label: "语言", value: member.languages } : null,
    member.occupation ? { label: "职业", value: member.occupation } : null,
  ].filter((r): r is InfoRow => r !== null);

  // Pick one memory — prefer non-empty content
  const memory = memories?.find((m) => m.content) ?? memories?.[0];

  return (
    <div
      className="absolute left-0 z-40 overflow-visible"
      style={{
        left: popoverLeft,
        top: popoverTop,
        width: "80%",
        maxHeight: popoverMaxHeight,
        transform: "translateX(-50%)",
        pointerEvents: "auto",
      }} 
  
      onMouseDown={(e) => e.stopPropagation()}
      onMouseMove={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    > 
  {/* Small pointer triangle: the card opens from the selected member node like a callout. */}
      <div
        className="relative h-3 pointer-events-none"
        style={{ left: arrowLeft - popoverWidth / 2 }}
      >
      
      <div
          className="w-0 h-0 border-x-[11px] border-b-[12px] border-x-transparent"
          style={{ borderBottomColor: "rgba(250,245,236,0.92)" }}
        />
      </div>

      <div className="mx-auto h-0 w-0 border-x-[12px] border-b-[12px] border-x-transparent border-b-[#F8EED8]" />
      
      {/* Card — frosted-glass bg in a separate layer so backdrop-filter isn't broken by overflow:hidden */}
    <div className="relative shadow-2xl rounded-3xl overflow-y-auto overscroll-contain" style={{ maxHeight: popoverMaxHeight - 12 }}>

      {/* Frosted glass background layer (no overflow:hidden so blur works) */}
        <div className="absolute inset-0 rounded-3xl pointer-events-none" style={{ background: "rgba(250,245,236,0.55)", backdropFilter: "blur(24px) saturate(1.6)", WebkitBackdropFilter: "blur(24px) saturate(1.6)", border: "1px solid rgba(196,174,136,0.45)" }} />
        {/* Content layer with overflow:hidden for child border-radius clipping */}
        <div className="relative rounded-3xl overflow-visible">

        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-9 h-[3px] rounded-full" style={{ background: "#C8B89A", opacity: 0.5 }} />
        </div>

        {/* ── Portrait + headline ─────────────────────────────────────────── */}
        <div className="px-4 pt-2 pb-3 flex items-start gap-4 relative">
          <div className="absolute top-0 right-3 flex items-center gap-1.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEditProfile(member.id);
              }}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors active:opacity-70"
              style={{ background: "#EDE4D8", color: "#6B4020" }}
            >
              编辑信息
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors active:bg-[#E8DDD0]/60"
              style={{ color: "#A89070" }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Portrait */}
          <div className="flex-shrink-0">
            <Avatar
              className="w-[72px] h-[72px] shadow-md"
              style={{ boxShadow: "0 0 0 2.5px #D4C4A8, 0 4px 12px rgba(80,50,20,0.18)" }}
            >
              <AvatarImage src={member.profilePhotoUrl ?? undefined} />
              <AvatarFallback
                className="font-serif text-2xl"
                style={{ background: "#EDE0C8", color: "#7A5028" }}
              >
                {initials(member)}
              </AvatarFallback>
            </Avatar>
          </div>

          {/* Name + relation pill */}
          <div className="flex-1 min-w-0 pt-1 pr-8">
            <h3 className="font-serif font-bold leading-tight" style={{ color: "#1E0F00", fontSize: 19 }}>
              {fullName(member)}
            </h3>
            {member.nickname && (
              <p className="text-[13px] italic mt-0.5" style={{ color: "#7A5028" }}>
                {member.nickname}
              </p>
            )}
            {(relationLabel || isPerspectiveCenter) && (
              <span
                className="inline-block mt-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{ background: "#EDE4D8", color: "#6B4020" }}
              >
                {isPerspectiveCenter ? "你" : relationLabel}
              </span>
            )}
          </div>
        </div>

        {/* ── Thin rule ─────────────────────────────────────────────────────── */}
        <div className="mx-4" style={{ height: 1, background: "rgba(196,174,136,0.4)" }} />

        {/* ── Info rows ─────────────────────────────────────────────────────── */}
        <div className="px-4 py-2.5 space-y-1.5">
          {infoRows.map((row, i) => (
            <div key={i} className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[10px] uppercase tracking-[0.1em] flex-shrink-0" style={{ color: "#B5A080" }}>
                {row.label}:
              </span>
              <span className="text-[13px] font-medium leading-snug truncate" style={{ color: "#2D1A08" }}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {/* ── Memory quote ──────────────────────────────────────────────────── */}
        {memory && (
          <>
            <div className="mx-4" style={{ height: 1, background: "rgba(196,174,136,0.4)" }} />
            <div className="px-5 py-3">
              <p className="font-serif text-[13px] italic leading-relaxed" style={{ color: "#5C3D1E" }}>
                "{memory.content || memory.title}"
              </p>
            </div>
          </>
        )}

        {/* ── Thin rule ─────────────────────────────────────────────────────── */}
        <div className="mx-4" style={{ height: 1, background: "rgba(196,174,136,0.4)" }} />

        {/* ── Action buttons ────────────────────────────────────────────────── */}
        <div className="px-4 py-4 flex flex-col gap-2.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewProfile(member.id);
            }}
            className="w-full py-3 rounded-2xl font-medium text-[13px] active:opacity-80 transition-opacity"
            style={{ background: "#C95C3F", color: "#FFF8F5" }}
          >
            查看 {member.firstName} 的更多信息
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddMember(member.id);
            }}
            className="w-full py-3 rounded-2xl font-semibold text-[13px] active:opacity-80 transition-opacity flex items-center justify-center gap-2"
            style={{ background: "#2D1A08", color: "#F5EFE6" }}
          >
            <UserPlus className="w-4 h-4" />
            添加 {member.firstName} 的亲属
          </button>

          {!isPerspectiveCenter && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSwitchPerspective(member.id);
              }}
              className="w-full py-3 rounded-2xl font-semibold text-[13px] active:opacity-80 transition-opacity flex items-center justify-center gap-2"
              style={{ border: "1.5px solid #D4C4A8", color: "#4A2E0E", background: "rgba(255,255,255,0.4)" }}
            >
              <span style={{ fontSize: 15 }}>⇄</span>
              切换到 {member.firstName} 的视角
            </button>
          )}
        </div>

        </div>{/* end content layer */}
      </div>{/* end outer card */}
      
    </div>
  );
}


// ── Member node ────────────────────────────────────────────────────────────────
const LABEL_H = 36; // px reserved above avatar for the relationship pill

function MemberNode({
  node, isSelf, isSelected, onClick, perspectiveId, nodeMap, rels, scale,
}: {
  node: LayoutNode;
  isSelf: boolean;
  isSelected: boolean;
  onClick: () => void;
  perspectiveId: number;
  nodeMap: Map<number, LayoutNode>;
  rels: Rel[];
  scale: number;
}) {
  const { member, isMe } = node;
  const dead = !!member.deathDate;
  const size = isMe ? NODE_R * 2 + 10 : NODE_R * 2;
  const fw = size + 20;
  const foW = fw + 160; // extra room for the hover Add button
  const fh = size + 52 + LABEL_H;

  const relInfo = !isMe ? getRelationTitle(node, perspectiveId, nodeMap, rels) : null;

  // Primary label fades in between scale 0.6–0.85; nickname fades in between 1.0–1.3
  const labelOpacity = Math.min(1, Math.max(0, (scale - 0.6) / 0.25));
  const nicknameOpacity = relInfo?.nickname
    ? Math.min(1, Math.max(0, (scale - 1.0) / 0.3))
    : 0;

  return (
    <foreignObject x={node.x - foW / 2} y={node.y - NODE_R - 4 - LABEL_H} width={foW} height={fh}>
      <div
        onClick={onClick}
        className="flex flex-col items-center cursor-pointer group select-none"
        style={{ width: fw, margin: "0 auto" }}
      >
        {/* ── Relationship label pill ── */}
        <div
          className="h-[36px] flex flex-col items-center justify-end gap-[3px] pb-[5px]"
          style={{ opacity: isMe ? 0 : labelOpacity, transition: "opacity 0.15s" }}
        >
          {relInfo && (
            <>
              <span className="text-[9px] font-semibold text-[#7A5C38] bg-[#F5ECD8] border border-[#D4C4A8]/70 px-[6px] py-[2px] rounded-full shadow-sm whitespace-nowrap leading-none tracking-wide">
                {relInfo.title}
              </span>
              {relInfo.nickname && (
                <span
                  className="text-[8px] text-[#A08060] italic whitespace-nowrap leading-none"
                  style={{ opacity: nicknameOpacity, transition: "opacity 0.2s" }}
                >
                  {relInfo.nickname}
                </span>
              )}
            </>
          )}
        </div>

        {/* ── Avatar ── */}
        <div className="relative">
          <Avatar
            style={{ width: size, height: size }}
            className={`shadow-md transition-all duration-150 group-hover:scale-110 ${
              isMe
                ? "ring-4 ring-primary ring-offset-3 ring-offset-[#F5EFE6]"
                : isSelected
                  ? "ring-3 ring-amber-500 ring-offset-2 ring-offset-[#F5EFE6] scale-105"
                  : dead
                    ? "ring-2 ring-muted-foreground/20 ring-offset-1 opacity-70"
                    : "ring-2 ring-border/50 ring-offset-1 ring-offset-[#F5EFE6]"
            }`}
          >
            <AvatarImage src={member.profilePhotoUrl ?? undefined} />
            <AvatarFallback
              className={`font-serif ${
                isMe ? "bg-primary/15 text-primary text-lg" :
                dead ? "bg-muted text-muted-foreground text-xs" :
                "bg-secondary/25 text-foreground/80 text-sm"
              }`}
            >
              {initials(member)}
            </AvatarFallback>
          </Avatar>
          {dead && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-muted rounded-full border border-[#F5EFE6] flex items-center justify-center">
              <span className="text-[7px] text-muted-foreground leading-none">†</span>
            </span>
          )}
          {isMe && (
            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-sm">
              视角主人公
            </span>
          )}
          {!isMe && isSelf && (
            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-amber-700 text-white text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-sm">
              You
            </span>
          )}

        </div>

        {/* ── Name ── */}
        <div className="text-center mt-3.5 px-1">
          <div
            className={`text-[11px] font-medium leading-tight transition-colors ${
              isMe
                ? "text-primary font-semibold group-hover:text-primary/80"
                : isSelected
                  ? "text-amber-700 font-semibold"
                  : "text-foreground/90 group-hover:text-primary"
            }`}
          >
            {fullName(member)}
          </div>
        </div>

      </div>
    </foreignObject>
  );
}

// ── Generation labels ─────────────────────────────────────────────────────────
const GEN_LABELS: Record<number, string> = {
  3: "曾祖辈", 2: "祖辈", 1: "我们的上一代",
  0: "我这一代", "-1": "我的下一代", "-2": "孙辈",
};
function GenLabels({ nodes, maxGen }: { nodes: LayoutNode[]; maxGen: number }) {
  const gens = [...new Set(nodes.map((n) => n.gen))].sort((a, b) => b - a);
  return (
    <>
      {gens.map((gen) => {
        const label = GEN_LABELS[gen] ?? (gen > 0 ? `祖辈（+${gen}）` : `后辈（${Math.abs(gen)}）`);
        const y = (maxGen - gen) * ROW_H + PADDING - 10;
        return (
          <text key={gen} x={PADDING / 2} y={y} fontSize={9} fill="#B5A080"
            fontFamily="Outfit, sans-serif" letterSpacing={0.8} textAnchor="start">
            {label.toUpperCase()}
          </text>
        );
      })}
    </>
  );
}

// ── Edge boundary indicators ──────────────────────────────────────────────────
type EdgeSide = "top" | "bottom" | "left" | "right";
function EdgeIndicator({ side, visible }: { side: EdgeSide; visible: boolean }) {
  if (!visible) return null;
  const sideClass: Record<EdgeSide, string> = {
    top: "top-14 left-1/2 -translate-x-1/2",
    bottom: "bottom-20 left-1/2 -translate-x-1/2",
    left: "left-3 top-1/2 -translate-y-1/2",
    right: "right-16 top-1/2 -translate-y-1/2",
  };
  const isVertical = side === "left" || side === "right";
  return (
    <div className={`absolute pointer-events-none flex items-center justify-center z-20 transition-opacity duration-300 ${sideClass[side]}`}>
      <div className="bg-white/80 backdrop-blur-sm border border-border/40 shadow-sm rounded-full px-3 py-1.5">
        <p className={`text-[10px] text-muted-foreground font-medium whitespace-nowrap ${isVertical ? "[writing-mode:vertical-lr] rotate-180" : ""}`}>
          没有更多记录
        </p>
      </div>
    </div>
  );
}

// ── Zoom controls ─────────────────────────────────────────────────────────────
function ZoomControls({
  onZoomIn, onZoomOut, onCenter, scale,
}: { onZoomIn: () => void; onZoomOut: () => void; onCenter: () => void; scale: number }) {
  return (
    <div className="absolute bottom-24 right-4 z-20 flex flex-col gap-1">
      <button onClick={onZoomIn}
        className="w-9 h-9 bg-white/90 backdrop-blur-sm border border-border/40 shadow-sm rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white transition-colors"
        disabled={scale >= 2.5}>
        <Plus className="w-4 h-4" />
      </button>
      <div className="bg-white/90 backdrop-blur-sm border border-border/40 shadow-sm rounded-lg px-2 py-1 text-center">
        <span className="text-[10px] text-muted-foreground font-medium">{Math.round(scale * 100)}%</span>
      </div>
      <button onClick={onZoomOut}
        className="w-9 h-9 bg-white/90 backdrop-blur-sm border border-border/40 shadow-sm rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white transition-colors"
        disabled={scale <= 0.3}>
        <Minus className="w-4 h-4" />
      </button>
      <button onClick={onCenter}
        className="w-9 h-9 bg-white/90 backdrop-blur-sm border border-border/40 shadow-sm rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white transition-colors mt-1">
        <Crosshair className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Tree() {
  const [, setLocation] = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);
  const { setDrifted, refocusCallback } = useTreeNav();

  // Pan/zoom
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const isPanning = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const lastPinchDist = useRef<number | null>(null);
  const hasCentered = useRef<number | null>(null); // tracks which perspectiveId has been centered

  // Live refs so zoomToNode doesn't need scale/pan as deps
  const scaleRef = useRef(scale);
  const panRef = useRef(pan);
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  useEffect(() => { panRef.current = pan; }, [pan]);
  const animRaf = useRef<number | null>(null);

  // Inertia momentum
  const velocity = useRef({ x: 0, y: 0 });
  const lastMoveTime = useRef(0);
  const momentumRaf = useRef<number | null>(null);

  // Edge visibility
  const [edgesVisible, setEdgesVisible] = useState({ top: false, bottom: false, left: false, right: false });

  const { data: me } = useGetMe();
  const { data: families, isLoading: loadingFamilies } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: members = [], isLoading: loadingMembers } = useListFamilyMembers(
    activeFamilyId || 0,
    { query: { enabled: !!activeFamilyId, queryKey: ["members", activeFamilyId] } },
  );
  const { data: relationships = [], isLoading: loadingRels } = useListRelationships(
    activeFamilyId || 0,
    { query: { enabled: !!activeFamilyId, queryKey: ["relationships", activeFamilyId] } },
  );
  const createMember = useCreateFamilyMember();
  const createRelationship = useCreateRelationship();
  const createMemory = useCreateMemory();
  const isAddingMember = createMember.isPending || createRelationship.isPending || createMemory.isPending;

  const myMember = useMemo(
    () => members.find((m) => m.linkedUserId === me?.id),
    [members, me],
  );

  // Who is the current center of perspective (defaults to logged-in user's member)
  const [perspectiveMemberId, setPerspectiveMemberId] = useState<number | null>(null);

  // Tapped member for ring highlight
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  // Member creation from a node
  const [addAnchorId, setAddAnchorId] = useState<number | null>(null);
  const [pendingFocusMemberId, setPendingFocusMemberId] = useState<number | null>(null);

  // Once myMember loads, set initial perspective
  useEffect(() => {
    if (myMember && perspectiveMemberId === null) {
      setPerspectiveMemberId(myMember.id);
    }
  }, [myMember, perspectiveMemberId]);

  const activePerspectiveId = perspectiveMemberId ?? myMember?.id;

  const layout = useMemo(() => {
    if (!activePerspectiveId || !members.length) return null;
    return buildLayout(activePerspectiveId, myMember?.id ?? -1, members, relationships);
  }, [activePerspectiveId, myMember, members, relationships]);

  const nodeMap = useMemo(
    () => new Map(layout?.nodes.map((n) => [n.member.id, n]) ?? []),
    [layout],
  );

  const perspectiveNode = layout?.nodes.find((n) => n.isMe);
  const isViewingOther = activePerspectiveId !== myMember?.id;
  const perspectiveMember = members.find((m) => m.id === activePerspectiveId);

  // Auto-detect which node is closest to the viewport center when zoomed in.
  // The card shows for this node — no tap required.
  const FOCUS_CENTER_PX = 110; // max screen-pixel distance from center to trigger card
  const focusedNode = useMemo<LayoutNode | null>(() => {
    if (scale < FOCUS_ZOOM_LEVEL || !layout) return null;
    const W = containerRef.current?.clientWidth ?? 0;
    const H = containerRef.current?.clientHeight ?? 0;
    if (!W || !H) return null;
    let best: LayoutNode | null = null;
    let bestDist = FOCUS_CENTER_PX;
    for (const node of layout.nodes) {
      const screenX = pan.x + node.x * scale;
      const screenY = pan.y + node.y * scale;
      const dist = Math.hypot(screenX - W / 2, screenY - H / 2);
      if (dist < bestDist) { bestDist = dist; best = node; }
    }
    return best;
  }, [layout, scale, pan]);

  // Clear selection when user zooms back out
  useEffect(() => {
    if (scale < FOCUS_ZOOM_LEVEL) setSelectedMemberId(null);
  }, [scale]);

  // ── Center on perspective node whenever it changes ─────────────────────────
  const doCenterOn = useCallback((node: LayoutNode, currentScale: number) => {
    if (!containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;
    setPan({
      x: W / 2 - node.x * currentScale,
      y: H / 2 - node.y * currentScale,
    });
  }, []);

  // ── Smooth zoom-to-node on tap ──────────────────────────────────────────────
  const zoomToNode = useCallback((node: LayoutNode) => {
    if (!containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;

    // Target: at least FOCUS_ZOOM_LEVEL; if already zoomed in further, stay there
    const targetScale = Math.max(FOCUS_ZOOM_LEVEL, scaleRef.current);
    const targetPan = {
      x: W / 2 - node.x * targetScale,
      y: H / 2 - node.y * targetScale,
    };

    const startScale = scaleRef.current;
    const startPan = { ...panRef.current };
    const duration = 320;
    const startTime = performance.now();
    const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    if (animRaf.current !== null) cancelAnimationFrame(animRaf.current);

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const e = ease(t);
      setScale(startScale + (targetScale - startScale) * e);
      setPan({
        x: startPan.x + (targetPan.x - startPan.x) * e,
        y: startPan.y + (targetPan.y - startPan.y) * e,
      });
      if (t < 1) animRaf.current = requestAnimationFrame(tick);
      else animRaf.current = null;
    };

    animRaf.current = requestAnimationFrame(tick);
  }, []); // deps via refs — stable reference

  useEffect(() => {
    if (!pendingFocusMemberId) return;
    const node = nodeMap.get(pendingFocusMemberId);
    if (!node) return;
    // TODO: Replace with a dedicated tree focus API if this page later exposes one.
    zoomToNode(node);
    setPendingFocusMemberId(null);
  }, [pendingFocusMemberId, nodeMap, zoomToNode]);

  // Register the refocus callback so MobileNav can re-center on the perspective owner
  useEffect(() => {
    if (!perspectiveNode) return;
    refocusCallback.current = () => { zoomToNode(perspectiveNode); };
    return () => { refocusCallback.current = null; };
  }, [perspectiveNode, zoomToNode, refocusCallback]);

  useEffect(() => {
    if (!perspectiveNode || !containerRef.current) return;
    if (hasCentered.current === activePerspectiveId) return; // already centered for this person
    hasCentered.current = activePerspectiveId!;
    setScale(1);
    doCenterOn(perspectiveNode, 1);
  }, [perspectiveNode, activePerspectiveId, doCenterOn]);

  const recenter = useCallback(() => {
    if (!perspectiveNode) return;
    doCenterOn(perspectiveNode, scale);
  }, [perspectiveNode, scale, doCenterOn]);

  // ── Edge check ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!layout || !containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;
    const THRESHOLD = 60;
    setEdgesVisible({
      top: pan.y > THRESHOLD,
      bottom: pan.y + layout.treeH * scale < H - THRESHOLD,
      left: pan.x > THRESHOLD,
      right: pan.x + layout.treeW * scale < W - THRESHOLD,
    });
  }, [pan, scale, layout]);

  // ── Inertia momentum ───────────────────────────────────────────────────────
  const startMomentum = useCallback(() => {
    if (momentumRaf.current) cancelAnimationFrame(momentumRaf.current);
    const decay = 0.91;
    const tick = () => {
      velocity.current.x *= decay;
      velocity.current.y *= decay;
      if (Math.abs(velocity.current.x) < 0.4 && Math.abs(velocity.current.y) < 0.4) {
        momentumRaf.current = null;
        return;
      }
      setPan((p) => ({ x: p.x + velocity.current.x, y: p.y + velocity.current.y }));
      momentumRaf.current = requestAnimationFrame(tick);
    };
    momentumRaf.current = requestAnimationFrame(tick);
  }, []);

  // ── Mouse events ───────────────────────────────────────────────────────────
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest?.("foreignObject, [data-tree-ui='true']")) return;
    if (momentumRaf.current) { cancelAnimationFrame(momentumRaf.current); momentumRaf.current = null; }
    velocity.current = { x: 0, y: 0 };
    isPanning.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    lastMoveTime.current = performance.now();
    setDrifted(true);
    setSelectedMemberId(null);
    e.preventDefault();
  }, [setDrifted]);
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning.current) return;
    const now = performance.now();
    const dt = now - lastMoveTime.current;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    if (dt > 0 && dt < 64) velocity.current = { x: dx / dt * 16, y: dy / dt * 16 };
    lastMoveTime.current = now;
    setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
  }, []);
  const handleMouseUp = useCallback(() => {
    isPanning.current = false;
    startMomentum();
  }, [startMomentum]);

  // ── Wheel zoom ─────────────────────────────────────────────────────────────
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const delta = e.deltaY < 0 ? 1.1 : 0.9;
    setScale((prev) => {
      const next = Math.max(0.25, Math.min(2.5, prev * delta));
      setPan((p) => ({
        x: mx - (mx - p.x) * (next / prev),
        y: my - (my - p.y) * (next / prev),
      }));
      return next;
    });
  }, []);

  // ── Touch events ───────────────────────────────────────────────────────────
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest?.("[data-tree-ui='true']")) return;


    if (momentumRaf.current) { cancelAnimationFrame(momentumRaf.current); momentumRaf.current = null; }
    velocity.current = { x: 0, y: 0 };
    if (e.touches.length === 1) {
      isPanning.current = true;
      lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lastMoveTime.current = performance.now();
      setDrifted(true);
    } else if (e.touches.length === 2) {
      isPanning.current = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      lastPinchDist.current = Math.hypot(dx, dy);
    }
  }, []);
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length === 1 && isPanning.current) {
      const now = performance.now();
      const dt = now - lastMoveTime.current;
      const dx = e.touches[0].clientX - lastMouse.current.x;
      const dy = e.touches[0].clientY - lastMouse.current.y;
      lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      if (dt > 0 && dt < 64) velocity.current = { x: dx / dt * 16, y: dy / dt * 16 };
      lastMoveTime.current = now;
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
    } else if (e.touches.length === 2 && lastPinchDist.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const delta = dist / lastPinchDist.current;
      lastPinchDist.current = dist;
      const rect = containerRef.current!.getBoundingClientRect();
      const cmx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const cmy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      setScale((prev) => {
        const next = Math.max(0.25, Math.min(2.5, prev * delta));
        setPan((p) => ({
          x: cmx - (cmx - p.x) * (next / prev),
          y: cmy - (cmy - p.y) * (next / prev),
        }));
        return next;
      });
    }
  }, []);
  const handleTouchEnd = useCallback(() => {
    isPanning.current = false;
    lastPinchDist.current = null;
    startMomentum();
  }, [startMomentum]);

  const zoomIn = () => {
    const W = containerRef.current?.clientWidth ?? 0;
    const H = containerRef.current?.clientHeight ?? 0;
    setScale((prev) => {
      const next = Math.min(2.5, prev * 1.2);
      setPan((p) => ({ x: W / 2 - (W / 2 - p.x) * (next / prev), y: H / 2 - (H / 2 - p.y) * (next / prev) }));
      return next;
    });
  };
  const zoomOut = () => {
    const W = containerRef.current?.clientWidth ?? 0;
    const H = containerRef.current?.clientHeight ?? 0;
    setScale((prev) => {
      const next = Math.max(0.25, prev / 1.2);
      setPan((p) => ({ x: W / 2 - (W / 2 - p.x) * (next / prev), y: H / 2 - (H / 2 - p.y) * (next / prev) }));
      return next;
    });
  };

  // ── Perspective switch ─────────────────────────────────────────────────────
  const switchPerspective = useCallback((memberId: number) => {
    hasCentered.current = null; // allow re-centering
    setPerspectiveMemberId(memberId);
    setSelectedMemberId(null);
  }, []);

  const returnToMyView = useCallback(() => {
    if (!myMember) return;
    hasCentered.current = null;
    setPerspectiveMemberId(myMember.id);
    setSelectedMemberId(null);
  }, [myMember]);

  // ── Add member from an existing node ────────────────────────────────────────
  const openAddMember = useCallback((memberId: number) => {
    setSelectedMemberId(memberId);
    setAddAnchorId(memberId);
  }, []);

  const closeAddMember = useCallback(() => {
    setAddAnchorId(null);
  }, []);

  const relationToTreeKind = (relationship?: string): RelationshipKind => {
    const value = relationship?.toLowerCase() ?? "";
    if (["biological mother", "biological father", "mother", "father", "step mother", "step father", "grandmother", "grandfather"].includes(value)) {
      return "parent";
    }
    if (value === "child") return "child";
    if (value === "partner / spouse") return "spouse";
    return "other";
  };

  const splitOfficialName = (officialName?: string, knownAs?: string) => {
    const source = officialName?.trim() || knownAs?.trim() || "";
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return { firstName: source, lastName: "" };
    return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
  };

  const compactLines = (lines: Array<string | undefined>) =>
    lines.map((line) => line?.trim()).filter((line): line is string => !!line);

  const submitAddMember = useCallback(async (draft: FamilyMemberDraft) => {
    if (!activeFamilyId || !addAnchorId) return;
    const officialName = draft.officialName?.trim();
    const knownAs = draft.knownAs?.trim();
    if (!officialName && !knownAs) return;

    const { firstName, lastName } = splitOfficialName(officialName, knownAs);
    const bioLines = compactLines([
      draft.longerMemoryText,
      draft.sharedMemory ? `Shared memory: ${draft.sharedMemory}` : undefined,
      draft.relationshipNotes ? `Relationship notes: ${draft.relationshipNotes}` : undefined,
      draft.migrationRoute ? `Migration route / lived places: ${draft.migrationRoute}` : undefined,
      draft.importantLifeEra ? `Important life era: ${draft.importantLifeEra}` : undefined,
    ]);

    const created = await createMember.mutateAsync({
      familyId: activeFamilyId,
      data: {
        firstName,
        lastName,
        nickname: knownAs || draft.povSpecificNickname || null,
        profilePhotoUrl: draft.photoUrl?.trim() || null,
        birthday: draft.solarBirthday || null,
        lunarBirthday: draft.lunarBirthday || null,
        deathDate: draft.deathDate || null,
        hometown: draft.hometown || draft.placeOfBirth || null,
        currentLocation: draft.placeOfResidency || null,
        occupation: draft.occupation || null,
        languages: draft.languages?.join(", ") || null,
        bio: bioLines.length ? bioLines.join("\n\n") : null,
        relationToCurrentPOV: draft.relationToCurrentPOV || null,
        relationToSelectedMember: draft.relationToSelectedMember || null,
        selectedExistingMemberId: addAnchorId,
        genderIdentity: draft.genderIdentity || null,
        alternativeNames: draft.alternativeNames ?? [],
        placeOfBirth: draft.placeOfBirth || null,
        placeOfResidency: draft.placeOfResidency || null,
        migrationRoute: draft.migrationRoute || null,
        education: draft.education || null,
        importantLifeEra: draft.importantLifeEra || null,
        povSpecificNickname: draft.povSpecificNickname || null,
        familyTitle: draft.familyTitle || null,
        relationshipNotes: draft.relationshipNotes || null,
        archiveTags: draft.archiveTags ?? [],
        isPrivateSensitive: !!draft.isPrivateSensitive,
      },
    });

    const relationshipKind = relationToTreeKind(draft.relationToSelectedMember);
    if (relationshipKind !== "other") {
      const relationshipData = (() => {
        if (relationshipKind === "parent") {
          return { fromMemberId: created.id, toMemberId: addAnchorId, type: "parent" };
        }
        if (relationshipKind === "child") {
          return { fromMemberId: addAnchorId, toMemberId: created.id, type: "parent" };
        }
        return { fromMemberId: addAnchorId, toMemberId: created.id, type: "spouse" };
      })();

      await createRelationship.mutateAsync({
        familyId: activeFamilyId,
        data: relationshipData,
      });
    }

    const memoryContent = compactLines([
      draft.memoryLine,
      draft.longerMemoryText,
      draft.sharedMemory,
    ]).join("\n\n");

    if (memoryContent) {
      await createMemory.mutateAsync({
        familyId: activeFamilyId,
        data: {
          title: `Memory of ${firstName || knownAs}`,
          content: memoryContent,
          type: "story",
          visibility: draft.isPrivateSensitive ? "private" : "family",
          source: "unsure",
          confidence: "unsure",
          relatedMemberIds: [created.id],
          tags: draft.archiveTags ?? [],
        },
      });
    }

    setAddAnchorId(null);
    setSelectedMemberId(created.id);
    setPendingFocusMemberId(created.id);
  }, [activeFamilyId, addAnchorId, createMember, createRelationship, createMemory]);

    const selectedProfileAnchor = useMemo(() => {
       if (!layout || !selectedMemberId || selectedMemberId === activePerspectiveId) return null;
    
        const selectedNode = layout.nodes.find((node) => node.member.id === selectedMemberId);
        if (!selectedNode) return null;
    
        return {
          x: pan.x + selectedNode.x * scale,
          y: pan.y + (selectedNode.y + NODE_R + 18) * scale,
        };
      }, [layout, selectedMemberId, activePerspectiveId, pan.x, pan.y, scale]);
    

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loadingFamilies || loadingMembers || loadingRels) {
    return (
      <div className="h-full flex items-center justify-center bg-[#F5EFE6]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-muted-foreground font-serif text-sm">家族树展开中……</p>
        </div>
      </div>
    );
  }

  if (!families?.length) {
    return (
      <div className="p-8 max-w-md mx-auto text-center mt-20">
        <h2 className="text-2xl font-serif font-bold mb-3">开始你的家庭档案</h2>
        <p className="text-muted-foreground mb-8 text-sm">
          创建一个家庭空间，开始保存故事和记忆。
        </p>
        <button onClick={() => setLocation("/setup")}
          className="bg-primary text-primary-foreground px-8 py-3 rounded-xl font-medium hover:bg-primary/90 transition-colors">
          创建家庭
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full" style={{ background: "#EDE3CE" }}>

      {/* ── Full-canvas pan/zoom area ─────────────────────────────────────────── */}
      <div
        ref={containerRef}
        className="absolute inset-0 overflow-visible"
        style={{ cursor: isPanning.current ? "grabbing" : "grab" }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Paper grain texture */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 1, opacity: 0.055, mixBlendMode: "multiply" }}
          preserveAspectRatio="none"
        >
          <defs>
            <filter id="tree-grain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter="url(#tree-grain)" fill="#8B6340" />
        </svg>

        {/* Subtle dot grid (pans with canvas) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
          <defs>
            <pattern id="bg-dots" x={pan.x % 32} y={pan.y % 32} width="32" height="32" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.8" fill="#A89070" opacity="0.18" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#bg-dots)" />
        </svg>

        {/* Radial vignette — soft edge atmosphere */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            zIndex: 2,
            background: "radial-gradient(ellipse 80% 70% at 50% 50%, transparent 40%, rgba(120, 90, 50, 0.22) 100%)",
          }}
        />

        {/* Tree canvas */}
        {layout && (
          <div
            style={{
              position: "absolute",
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: "0 0",
              willChange: "transform",
              zIndex: 3,
            }}
          >
            <svg
              width={layout.treeW}
              height={layout.treeH}
              style={{ display: "block", overflow: "visible" }}
            >
              <GenLabels nodes={layout.nodes} maxGen={layout.maxGen} />
              <TreeEdges edges={layout.edges} nodeMap={nodeMap} />
              <SpouseLines edges={layout.edges} nodeMap={nodeMap} />
              {layout.nodes.map((node) => {
                const isFocusedNode = focusedNode?.member.id === node.member.id;
                const dimOpacity = focusedNode === null ? 1 : isFocusedNode ? 1 : 0.38;
                return (
                  <g
                    key={node.member.id}
                    style={{ opacity: dimOpacity, transition: "opacity 0.4s ease" }}
                  >
                    <MemberNode
                      node={node}
                      isSelf={node.member.id === myMember?.id}
                      isSelected={node.member.id === selectedMemberId}
                      onClick={() => {
                        setSelectedMemberId(node.member.id);
                        zoomToNode(node);
                      }}
                      perspectiveId={activePerspectiveId ?? -1}
                      nodeMap={nodeMap}
                      rels={relationships}
                      scale={scale}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Edge indicators */}
        <EdgeIndicator side="top" visible={edgesVisible.top} />
        <EdgeIndicator side="bottom" visible={edgesVisible.bottom} />
        <EdgeIndicator side="left" visible={edgesVisible.left} />
        <EdgeIndicator side="right" visible={edgesVisible.right} />

        {/* Zoom controls */}
        <ZoomControls onZoomIn={zoomIn} onZoomOut={zoomOut} onCenter={recenter} scale={scale} />

        {/* Hint pill — shown only when card is not visible */}
        {perspectiveNode && !focusedNode && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-none z-10">
            <div className="bg-[#FDFAF5]/75 backdrop-blur-sm border border-[#D4C4A8]/40 rounded-full px-3 py-1.5 shadow-sm">
              <p className="text-[10px] text-[#9B8B7A] whitespace-nowrap tracking-wide">
                点击一位家人来聚焦
              </p>
            </div>
          </div>
        )}

        {/* Progressive add member flow */}
        <AddMemberFlow
          anchorMember={(members as Member[]).find((m) => m.id === addAnchorId) ?? null}
          perspectiveMemberName={perspectiveMember ? fullName(perspectiveMember) : undefined}
          isSaving={isAddingMember}
          onCancel={closeAddMember}
          onSave={submitAddMember}
          
        />

        {/* Member profile card — slides up on node tap/click */}
        {activePerspectiveId && (
          <MemberProfileCard
            member={selectedMemberId ? (members as Member[]).find((m) => m.id === selectedMemberId) ?? null : null}
            perspectiveId={activePerspectiveId}
            familyId={activeFamilyId ?? 0}
            nodeMap={nodeMap}
            rels={relationships}
            show={!!selectedMemberId && selectedMemberId !== activePerspectiveId}
            anchor={selectedProfileAnchor}
            onAddMember={(id) => openAddMember(id)}
            onEditProfile={(id) => setLocation(`/people/${id}/edit`)}
            onDismiss={() => setSelectedMemberId(null)}
            onSwitchPerspective={switchPerspective}
            onViewProfile={(id) => setLocation(`/people/${id}`)}
          />
        )}
      </div>

      {/* ── Floating header overlay ───────────────────────────────────────────── */}
      <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none px-3 pt-3">
        <div className="pointer-events-auto bg-[#FDFAF5]/82 backdrop-blur-md border border-[#D4C4A8]/35 rounded-2xl px-4 py-2.5 shadow-lg flex items-center justify-between">
          <p className="text-[11px] text-[#7A5C38]/80 uppercase tracking-[0.12em] font-semibold">
            {families?.[0]?.name}
          </p>
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 text-[10px] text-[#9B8B7A]/70">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-2.5 h-2.5 text-rose-300 fill-rose-200" /> 伴侣
              </span>
              <span className="w-px h-3 bg-[#D4C4A8]/50" />
              <span>祖辈 / 子女</span>
            </div>
            <button
              onClick={() => setLocation("/settings")}
              className="p-1.5 rounded-xl hover:bg-[#D4C4A8]/30 text-[#9B8B7A] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Perspective banner — floats below the header pill */}
        {isViewingOther && perspectiveMember && (
          <div className="mt-2 pointer-events-auto bg-[#FFF8E8]/90 backdrop-blur-md border border-amber-200/50 rounded-xl px-3.5 py-2 shadow-md flex items-center gap-2">
            <button
              onClick={returnToMyView}
              className="flex items-center gap-1 text-amber-700 hover:text-amber-900 transition-colors text-[11px] font-semibold"
            >
              <ChevronLeft className="w-3 h-3" />
              我的视角
            </button>
            <span className="text-amber-300/80 text-xs">|</span>
            <p className="text-[11px] text-amber-700/90">
              正在从 <span className="font-semibold">{fullName(perspectiveMember)}</span> 的视角查看
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
