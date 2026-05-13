import { useMemo, useState } from "react";
import {
  useListFamilies,
  useListFamilyMembers,
  useListRelationships,
  useGetMe,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart, Settings } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
type Member = {
  id: number;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  birthday?: string | null;
  deathDate?: string | null;
  profilePhotoUrl?: string | null;
  linkedUserId?: number | null;
};

type Rel = { id: number; fromMemberId: number; toMemberId: number; type: string };

// ── Helpers ───────────────────────────────────────────────────────────────────
const getYear = (d?: string | null) => (d ? d.slice(0, 4) : null);
const formatYears = (m: Member) => {
  const b = getYear(m.birthday);
  const d = getYear(m.deathDate);
  return b ? (d ? `${b} – ${d}` : `${b} –`) : "";
};
const fullName = (m: Member) => `${m.firstName} ${m.lastName}`.trim();
const initials = (m: Member) =>
  `${m.firstName?.[0] ?? ""}${m.lastName?.[0] ?? ""}`.toUpperCase();
const birthYear = (m: Member | undefined) =>
  m?.birthday ? parseInt(m.birthday.slice(0, 4)) : 9999;

// ── Layout constants ──────────────────────────────────────────────────────────
const COL_W = 110;   // px per column
const ROW_H = 200;   // px per row (generation)
const NODE_R = 38;   // avatar radius px
const ME_COL = 4;    // fixed column for ME

// ── Layout engine ─────────────────────────────────────────────────────────────
interface LayoutNode {
  member: Member;
  col: number;   // column index (can be fractional → rounded for pixel)
  gen: number;   // generation (0=ME, +ve=ancestor, -ve=descendant)
  x: number;     // pixel x (center)
  y: number;     // pixel y (center of avatar)
  isMe: boolean;
}

interface LayoutEdge {
  fromId: number;
  toId: number;
  type: "parent" | "spouse";
}

function buildLayout(
  meId: number,
  members: Member[],
  rels: Rel[],
): { nodes: LayoutNode[]; edges: LayoutEdge[]; totalW: number; totalH: number } {
  const byId = new Map(members.map((m) => [m.id, m]));

  // ── Step 1: BFS from ME to assign generations ───────────────────────────
  const genMap = new Map<number, number>();
  genMap.set(meId, 0);
  const q: { id: number; gen: number }[] = [{ id: meId, gen: 0 }];
  const vis = new Set([meId]);
  while (q.length) {
    const { id, gen } = q.shift()!;
    for (const r of rels) {
      if (r.type === "parent" && r.toMemberId === id && !vis.has(r.fromMemberId)) {
        vis.add(r.fromMemberId);
        genMap.set(r.fromMemberId, gen + 1);
        q.push({ id: r.fromMemberId, gen: gen + 1 });
      }
      if (r.type === "parent" && r.fromMemberId === id && !vis.has(r.toMemberId)) {
        vis.add(r.toMemberId);
        genMap.set(r.toMemberId, gen - 1);
        q.push({ id: r.toMemberId, gen: gen - 1 });
      }
    }
  }
  // spouses get same gen
  for (const r of rels.filter((r) => r.type === "spouse")) {
    if (genMap.has(r.fromMemberId) && !genMap.has(r.toMemberId))
      genMap.set(r.toMemberId, genMap.get(r.fromMemberId)!);
    else if (genMap.has(r.toMemberId) && !genMap.has(r.fromMemberId))
      genMap.set(r.fromMemberId, genMap.get(r.toMemberId)!);
  }

  const maxGen = Math.max(...genMap.values());
  const minGen = Math.min(...genMap.values());

  // helpers
  const spouseOf = (id: number) => {
    const r = rels.find(
      (r) => r.type === "spouse" && (r.fromMemberId === id || r.toMemberId === id),
    );
    return r ? (r.fromMemberId === id ? r.toMemberId : r.fromMemberId) : undefined;
  };
  const childrenOf = (id: number) =>
    rels.filter((r) => r.type === "parent" && r.fromMemberId === id).map((r) => r.toMemberId);
  const parentsOf = (id: number) =>
    rels.filter((r) => r.type === "parent" && r.toMemberId === id).map((r) => r.fromMemberId);
  const coupleChildren = (id: number) => {
    const own = childrenOf(id);
    const sp = spouseOf(id);
    return sp ? [...new Set([...own, ...childrenOf(sp)])] : own;
  };

  // ── Step 2: Classify paternal / maternal ─────────────────────────────────
  // ME's parents sorted by birth year: earlier = father (paternal)
  const meParentIds = parentsOf(meId)
    .filter((id) => genMap.has(id))
    .sort((a, b) => birthYear(byId.get(a)) - birthYear(byId.get(b)));
  const fatherId = meParentIds[0];
  const motherId = meParentIds[1];

  const paternalSet = new Set<number>();
  const maternalSet = new Set<number>();

  function bfsRelatives(startId: number, target: Set<number>) {
    const visited = new Set([meId]);
    const bq = [startId];
    while (bq.length) {
      const cur = bq.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      target.add(cur);
      // go up (parents), sideways (siblings via parents), and down (children)
      [...parentsOf(cur), ...childrenOf(cur)].forEach((n) => {
        if (!visited.has(n) && genMap.has(n)) bq.push(n);
      });
      // include spouse
      const sp = spouseOf(cur);
      if (sp && !visited.has(sp) && genMap.has(sp)) {
        target.add(sp);
        bq.push(sp);
      }
    }
  }

  if (fatherId) bfsRelatives(fatherId, paternalSet);
  if (motherId) bfsRelatives(motherId, maternalSet);

  // ── Step 3: Assign columns ───────────────────────────────────────────────
  const colMap = new Map<number, number>(); // memberId → column
  colMap.set(meId, ME_COL);

  // Place ME's children below ME (centered)
  const meChildren = coupleChildren(meId).filter((id) => genMap.has(id));
  meChildren.sort((a, b) => birthYear(byId.get(a)) - birthYear(byId.get(b)));
  meChildren.forEach((cid, i) => {
    const offset = i - (meChildren.length - 1) / 2;
    colMap.set(cid, ME_COL + offset * 2);
  });

  // Place ME's parents
  if (fatherId) colMap.set(fatherId, ME_COL - 1);
  if (motherId) colMap.set(motherId, ME_COL + 1);

  // Paternal uncles (siblings of father, sorted by birth year, placed left of father)
  if (fatherId) {
    const fatherParents = parentsOf(fatherId).filter((id) => genMap.has(id));
    const paternalUncles: number[] = [];
    for (const gp of fatherParents) {
      coupleChildren(gp)
        .filter((id) => id !== fatherId && !colMap.has(id) && genMap.has(id))
        .forEach((id) => paternalUncles.push(id));
    }
    const uniqueUncles = [...new Set(paternalUncles)].sort(
      (a, b) => birthYear(byId.get(b)) - birthYear(byId.get(a)), // youngest first (closest to father)
    );
    uniqueUncles.forEach((uncleId, i) => {
      const col = (colMap.get(fatherId!) ?? ME_COL - 1) - (i + 1);
      colMap.set(uncleId, col);
      // Place uncle's children below uncle
      const cousins = coupleChildren(uncleId)
        .filter((id) => !colMap.has(id) && genMap.has(id))
        .sort((a, b) => birthYear(byId.get(a)) - birthYear(byId.get(b)));
      cousins.forEach((cousinId, j) => {
        const offset = j - (cousins.length - 1) / 2;
        colMap.set(cousinId, col + offset);
      });
    });
  }

  // Maternal uncles (siblings of mother, placed right of mother)
  if (motherId) {
    const motherParents = parentsOf(motherId).filter((id) => genMap.has(id));
    const maternalUncles: number[] = [];
    for (const gp of motherParents) {
      coupleChildren(gp)
        .filter((id) => id !== motherId && !colMap.has(id) && genMap.has(id))
        .forEach((id) => maternalUncles.push(id));
    }
    const uniqueUncles = [...new Set(maternalUncles)].sort(
      (a, b) => birthYear(byId.get(a)) - birthYear(byId.get(b)), // oldest first (closest to mother)
    );
    uniqueUncles.forEach((uncleId, i) => {
      const col = (colMap.get(motherId!) ?? ME_COL + 1) + (i + 1);
      colMap.set(uncleId, col);
      const cousins = coupleChildren(uncleId)
        .filter((id) => !colMap.has(id) && genMap.has(id))
        .sort((a, b) => birthYear(byId.get(a)) - birthYear(byId.get(b)));
      cousins.forEach((cousinId, j) => {
        const offset = j - (cousins.length - 1) / 2;
        colMap.set(cousinId, col + offset);
      });
    });
  }

  // Place grandparents and great-grandparents above their children (midpoint)
  for (let gen = 2; gen <= maxGen; gen++) {
    const genMembers = members.filter((m) => genMap.get(m.id) === gen && !colMap.has(m.id));
    for (const m of genMembers) {
      // Find their children that are already placed
      const kids = coupleChildren(m.id).filter((id) => colMap.has(id));
      if (kids.length === 0) continue;
      const midX = kids.reduce((s, id) => s + colMap.get(id)!, 0) / kids.length;
      // Check if this member has a spouse already placed
      const sp = spouseOf(m.id);
      if (sp && colMap.has(sp)) {
        // Both already placed, skip
        continue;
      }
      if (sp && !colMap.has(sp)) {
        // Place both as couple around midX
        colMap.set(m.id, midX - 0.5);
        colMap.set(sp, midX + 0.5);
      } else {
        colMap.set(m.id, midX);
      }
    }
  }

  // Any remaining unplaced members: place adjacent to their spouse or at edge
  for (const [id] of genMap.entries()) {
    if (!colMap.has(id)) {
      const sp = spouseOf(id);
      if (sp && colMap.has(sp)) {
        colMap.set(id, colMap.get(sp)! + 1);
      } else {
        colMap.set(id, ME_COL); // fallback
      }
    }
  }

  // ── Step 4: Normalize columns to integer offsets ─────────────────────────
  // Collect all column values and find unique sorted set
  const allCols = [...colMap.values()].sort((a, b) => a - b);
  const uniqueSorted = [...new Set(allCols)];
  // Map each unique column value to an integer index with spacing
  const colIndex = new Map<number, number>();
  uniqueSorted.forEach((c, i) => colIndex.set(c, i));
  const normalizedCol = (raw: number) => colIndex.get(raw) ?? 0;

  const totalCols = uniqueSorted.length;
  const totalRows = maxGen - minGen + 1;
  const totalW = totalCols * COL_W + COL_W;
  const totalH = totalRows * ROW_H + 40;

  const genToY = (gen: number) => (maxGen - gen) * ROW_H + NODE_R + 20;

  // ── Step 5: Build node list ───────────────────────────────────────────────
  const nodes: LayoutNode[] = [];
  for (const [id, gen] of genMap.entries()) {
    const member = byId.get(id);
    if (!member) continue;
    const rawCol = colMap.get(id) ?? ME_COL;
    const col = normalizedCol(rawCol);
    nodes.push({
      member,
      col,
      gen,
      x: col * COL_W + COL_W / 2,
      y: genToY(gen),
      isMe: id === meId,
    });
  }

  // ── Step 6: Build edges ───────────────────────────────────────────────────
  const edges: LayoutEdge[] = rels
    .filter((r) => genMap.has(r.fromMemberId) && genMap.has(r.toMemberId))
    .map((r) => ({ fromId: r.fromMemberId, toId: r.toMemberId, type: r.type as "parent" | "spouse" }));

  return { nodes, edges, totalW, totalH };
}

// ── SVG Connections ───────────────────────────────────────────────────────────
function TreeEdges({
  edges,
  nodeMap,
}: {
  edges: LayoutEdge[];
  nodeMap: Map<number, LayoutNode>;
}) {
  const parentEdges = edges.filter((e) => e.type === "parent");

  // Group children by their parents (couple or single)
  // For each child, draw a connection from the midpoint of its parents down to the child
  const childGroups = new Map<number, number[]>(); // childId → parentIds
  for (const e of parentEdges) {
    if (!childGroups.has(e.toId)) childGroups.set(e.toId, []);
    childGroups.get(e.toId)!.push(e.fromId);
  }

  return (
    <g>
      {[...childGroups.entries()].map(([childId, parentIds]) => {
        const child = nodeMap.get(childId);
        if (!child) return null;
        const parents = parentIds.map((id) => nodeMap.get(id)).filter(Boolean) as LayoutNode[];
        if (parents.length === 0) return null;

        const midX =
          parents.reduce((s, p) => s + p.x, 0) / parents.length;
        const midY =
          parents.reduce((s, p) => s + p.y, 0) / parents.length + NODE_R + 12;
        const childTopY = child.y - NODE_R - 2;
        const midpointY = (midY + childTopY) / 2;

        return (
          <g key={`edge-${childId}`}>
            {/* Line from parent(s) midpoint down to child */}
            <path
              d={`M ${midX} ${midY} L ${midX} ${midpointY} L ${child.x} ${midpointY} L ${child.x} ${childTopY}`}
              fill="none"
              stroke="#C9B99A"
              strokeWidth={1.5}
              strokeDasharray={parents.length > 1 ? "none" : "4,3"}
            />
            {/* Individual lines from each parent down to midpoint (when couple) */}
            {parents.length > 1 &&
              parents.map((p) => (
                <line
                  key={p.member.id}
                  x1={p.x}
                  y1={p.y + NODE_R + 2}
                  x2={p.x}
                  y2={midY - 8}
                  stroke="#C9B99A"
                  strokeWidth={1.5}
                />
              ))}
          </g>
        );
      })}
    </g>
  );
}

// ── Member card ───────────────────────────────────────────────────────────────
function MemberCard({
  node,
  onClick,
}: {
  node: LayoutNode;
  onClick: () => void;
}) {
  const { member, isMe } = node;
  const dead = !!member.deathDate;
  const avatarSize = isMe ? NODE_R * 2 + 8 : NODE_R * 2;

  return (
    <foreignObject
      x={node.x - avatarSize / 2 - 8}
      y={node.y - NODE_R - 4}
      width={avatarSize + 16}
      height={avatarSize + 48}
    >
      <div
        onClick={onClick}
        className="flex flex-col items-center cursor-pointer group select-none"
        style={{ width: avatarSize + 16 }}
      >
        <div className="relative">
          <Avatar
            style={{ width: avatarSize, height: avatarSize }}
            className={`shadow-md transition-transform group-hover:scale-110 ${
              isMe
                ? "ring-4 ring-primary ring-offset-3 ring-offset-[#F8F4EF]"
                : dead
                  ? "ring-2 ring-muted-foreground/25 ring-offset-1 opacity-75"
                  : "ring-2 ring-border/60 ring-offset-1 ring-offset-[#F8F4EF]"
            }`}
          >
            <AvatarImage src={member.profilePhotoUrl ?? undefined} />
            <AvatarFallback
              className={`font-serif ${
                isMe
                  ? "bg-primary/15 text-primary text-base"
                  : dead
                    ? "bg-muted text-muted-foreground text-xs"
                    : "bg-secondary/30 text-foreground/80 text-xs"
              }`}
            >
              {initials(member)}
            </AvatarFallback>
          </Avatar>
          {dead && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-muted rounded-full border border-[#F8F4EF] flex items-center justify-center">
              <span className="text-[7px] text-muted-foreground">†</span>
            </span>
          )}
          {isMe && (
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap">
              ME
            </span>
          )}
        </div>

        <div className="text-center mt-3 px-1">
          <div
            className={`text-[11px] font-medium leading-tight group-hover:text-primary transition-colors ${
              isMe ? "text-primary font-semibold" : "text-foreground"
            }`}
          >
            {fullName(member)}
          </div>
          {formatYears(member) && (
            <div className="text-[9px] text-muted-foreground mt-0.5">
              {formatYears(member)}
            </div>
          )}
        </div>
      </div>
    </foreignObject>
  );
}

// ── Spouse hearts ─────────────────────────────────────────────────────────────
function SpouseHearts({
  edges,
  nodeMap,
}: {
  edges: LayoutEdge[];
  nodeMap: Map<number, LayoutNode>;
}) {
  const seen = new Set<string>();
  return (
    <g>
      {edges
        .filter((e) => e.type === "spouse")
        .map((e) => {
          const key = [e.fromId, e.toId].sort().join("-");
          if (seen.has(key)) return null;
          seen.add(key);
          const a = nodeMap.get(e.fromId);
          const b = nodeMap.get(e.toId);
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={`heart-${key}`}>
              {/* Dashed line between spouses */}
              <line
                x1={Math.min(a.x, b.x) + NODE_R + 2}
                y1={my}
                x2={Math.max(a.x, b.x) - NODE_R - 2}
                y2={my}
                stroke="#F0BDB4"
                strokeWidth={1.5}
                strokeDasharray="3,2"
              />
              {/* Heart */}
              <text
                x={mx}
                y={my + 5}
                textAnchor="middle"
                fontSize={12}
                fill="#E87461"
              >
                ♥
              </text>
            </g>
          );
        })}
    </g>
  );
}

// ── Generation labels ─────────────────────────────────────────────────────────
const GEN_LABELS: Record<number, string> = {
  3: "Great-grandparents",
  2: "Grandparents",
  1: "Parents",
  0: "Your generation",
  "-1": "Children",
};

function GenerationLabels({
  genMap,
  maxGen,
}: {
  genMap: Map<number, number>;
  maxGen: number;
}) {
  const gens = [...new Set(genMap.values())].sort((a, b) => b - a);
  return (
    <>
      {gens.map((gen) => {
        const label = GEN_LABELS[gen] ?? (gen > 0 ? `+${gen} generations` : `${Math.abs(gen)} gen below`);
        const y = (maxGen - gen) * ROW_H + 6;
        return (
          <text
            key={gen}
            x={6}
            y={y}
            fontSize={9}
            fill="#A8957A"
            fontFamily="'Outfit', sans-serif"
            letterSpacing={1}
            className="uppercase"
          >
            {label}
          </text>
        );
      })}
    </>
  );
}

// ── Main Tree page ────────────────────────────────────────────────────────────
export default function Tree() {
  const [, setLocation] = useLocation();
  const [showTooltip, setShowTooltip] = useState(true);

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

  const meMember = useMemo(
    () => members.find((m) => m.linkedUserId === me?.id),
    [members, me],
  );

  const layout = useMemo(() => {
    if (!meMember || members.length === 0) return null;
    return buildLayout(meMember.id, members, relationships);
  }, [meMember, members, relationships]);

  const nodeMap = useMemo(() => {
    if (!layout) return new Map<number, LayoutNode>();
    return new Map(layout.nodes.map((n) => [n.member.id, n]));
  }, [layout]);

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loadingFamilies || loadingMembers || loadingRels) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-muted-foreground font-serif text-sm">Unfolding the tree…</p>
        </div>
      </div>
    );
  }

  if (!families?.length) {
    return (
      <div className="p-8 max-w-md mx-auto text-center mt-20">
        <h2 className="text-2xl font-serif font-bold mb-3">Start your family archive</h2>
        <p className="text-muted-foreground mb-8 text-sm">
          Create your family space to begin preserving stories and memories.
        </p>
        <button
          onClick={() => setLocation("/setup")}
          className="bg-primary text-primary-foreground px-8 py-3 rounded-xl font-medium hover:bg-primary/90 transition-colors"
        >
          Create Family
        </button>
      </div>
    );
  }

  const meNode = layout?.nodes.find((n) => n.isMe);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-full flex flex-col bg-[#F8F4EF]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#F8F4EF]/90 backdrop-blur-sm border-b border-border/30 flex-shrink-0">
        <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">
          {families?.[0]?.name}
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Heart className="w-3 h-3 text-rose-300 fill-rose-200" />
            <span>Spouse</span>
            <span className="ml-2 w-3 h-px bg-muted-foreground/40 inline-block" />
            <span className="ml-1">Parent</span>
          </div>
          <button
            onClick={() => setLocation("/settings")}
            className="p-1.5 rounded-lg hover:bg-black/5 text-muted-foreground"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable canvas */}
      <div className="flex-1 overflow-auto">
        {layout && (
          <div style={{ position: "relative", minWidth: layout.totalW, minHeight: layout.totalH }}>
            {/* ME tooltip */}
            {meNode && showTooltip && (
              <div
                className="absolute z-10 bg-white rounded-2xl shadow-lg border border-border/40 px-4 py-3 w-44"
                style={{ left: meNode.x + NODE_R + 14, top: meNode.y - 20 }}
              >
                <button
                  onClick={() => setShowTooltip(false)}
                  className="absolute top-2 right-2.5 text-muted-foreground/40 hover:text-muted-foreground text-sm leading-none"
                >
                  ×
                </button>
                <div className="flex items-center gap-1.5 mb-1">
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-300" />
                  <span className="text-xs font-medium">This is you.</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Your perspective.
                  <br />
                  Your memories.
                </p>
              </div>
            )}

            <svg
              width={layout.totalW}
              height={layout.totalH}
              style={{ position: "absolute", top: 0, left: 0 }}
            >
              {/* Background texture */}
              <defs>
                <pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="3" cy="3" r="1" fill="#C9B99A" opacity="0.2" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#dots)" />

              {/* Generation labels */}
              <GenerationLabels
                genMap={new Map(layout.nodes.map((n) => [n.member.id, n.gen]))}
                maxGen={Math.max(...layout.nodes.map((n) => n.gen))}
              />

              {/* Connection lines */}
              <TreeEdges edges={layout.edges} nodeMap={nodeMap} />

              {/* Spouse hearts */}
              <SpouseHearts edges={layout.edges} nodeMap={nodeMap} />

              {/* Member cards */}
              {layout.nodes.map((node) => (
                <MemberCard
                  key={node.member.id}
                  node={node}
                  onClick={() => setLocation(`/people/${node.member.id}`)}
                />
              ))}
            </svg>
          </div>
        )}

        {!layout && members.length > 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-muted-foreground">Could not find your profile in the tree.</p>
          </div>
        )}
      </div>
    </div>
  );
}
