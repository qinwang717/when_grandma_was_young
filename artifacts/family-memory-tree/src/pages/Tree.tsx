import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import {
  useListFamilies,
  useListFamilyMembers,
  useListRelationships,
  useGetMe,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart, Settings, Plus, Minus, Crosshair } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
type Member = {
  id: number;
  firstName: string;
  lastName: string;
  birthday?: string | null;
  deathDate?: string | null;
  profilePhotoUrl?: string | null;
  linkedUserId?: number | null;
};
type Rel = { id: number; fromMemberId: number; toMemberId: number; type: string };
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
const COL_W = 120;
const ROW_H = 210;
const NODE_R = 38;
const ME_COL = 4;
const PADDING = 60;

// ── Layout engine ─────────────────────────────────────────────────────────────
function buildLayout(meId: number, members: Member[], rels: Rel[]) {
  const byId = new Map(members.map((m) => [m.id, m]));

  // BFS from ME → assign generations
  const genMap = new Map<number, number>();
  genMap.set(meId, 0);
  const bq: { id: number; gen: number }[] = [{ id: meId, gen: 0 }];
  const vis = new Set([meId]);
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
  colMap.set(meId, ME_COL);

  // ME's children
  const meChildren = coupleChildren(meId).filter((id) => genMap.has(id))
    .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)));
  meChildren.forEach((cid, i) => {
    colMap.set(cid, ME_COL + (i - (meChildren.length - 1) / 2) * 2);
  });

  // ME's parents (father = earlier birth year → left)
  const meParents = parentsOf(meId).filter((id) => genMap.has(id))
    .sort((a, b) => bYear(byId.get(a)) - bYear(byId.get(b)));
  const fatherId = meParents[0];
  const motherId = meParents[1];
  if (fatherId) colMap.set(fatherId, ME_COL - 1);
  if (motherId) colMap.set(motherId, ME_COL + 1);

  // Paternal uncles — youngest closest to father (so oldest is furthest left)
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

  // Maternal uncles — oldest closest to mother (so youngest is furthest right)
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

  // Grandparents and above: midpoint of their children
  for (let gen = 2; gen <= maxGen; gen++) {
    const genMembers = members.filter((m) => genMap.get(m.id) === gen && !colMap.has(m.id));
    for (const m of genMembers) {
      if (colMap.has(m.id)) continue;
      const kids = coupleChildren(m.id).filter((k) => colMap.has(k));
      if (!kids.length) continue;
      const midX = kids.reduce((s, k) => s + colMap.get(k)!, 0) / kids.length;
      const sp = spouseOf(m.id);
      if (sp && !colMap.has(sp)) {
        colMap.set(m.id, midX - 0.5);
        colMap.set(sp, midX + 0.5);
      } else if (!colMap.has(m.id)) {
        colMap.set(m.id, midX);
      }
    }
  }

  // Fallback for any unplaced
  for (const [id] of genMap.entries()) {
    if (!colMap.has(id)) {
      const sp = spouseOf(id);
      colMap.set(id, sp && colMap.has(sp) ? colMap.get(sp)! + 1 : ME_COL);
    }
  }

  // Normalize raw columns → integer indices with spacing
  const allRawCols = [...colMap.values()].sort((a, b) => a - b);
  const uniqueSorted = [...new Set(allRawCols)];
  const colIndex = new Map(uniqueSorted.map((c, i) => [c, i]));
  const normCol = (raw: number) => colIndex.get(raw) ?? 0;

  const totalCols = uniqueSorted.length;
  const genToY = (gen: number) => (maxGen - gen) * ROW_H + NODE_R + PADDING;

  // Tree bounding box (in canvas coords)
  const treeW = totalCols * COL_W + PADDING * 2;
  const treeH = (maxGen - minGen + 1) * ROW_H + NODE_R * 2 + PADDING * 2;

  // Build nodes
  const nodes: LayoutNode[] = [];
  for (const [id, gen] of genMap.entries()) {
    const member = byId.get(id);
    if (!member) continue;
    const col = normCol(colMap.get(id) ?? ME_COL);
    nodes.push({
      member, col, gen,
      x: PADDING + col * COL_W + COL_W / 2,
      y: genToY(gen),
      isMe: id === meId,
    });
  }

  // Build edges
  const edges: LayoutEdge[] = rels
    .filter((r) => genMap.has(r.fromMemberId) && genMap.has(r.toMemberId))
    .map((r) => ({ fromId: r.fromMemberId, toId: r.toMemberId, type: r.type as "parent" | "spouse" }));

  return { nodes, edges, treeW, treeH, maxGen, minGen };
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

// ── Member node (rendered as SVG foreignObject) ───────────────────────────────
function MemberNode({ node, onClick }: { node: LayoutNode; onClick: () => void }) {
  const { member, isMe } = node;
  const dead = !!member.deathDate;
  const size = isMe ? NODE_R * 2 + 10 : NODE_R * 2;
  const fw = size + 20;
  const fh = size + 52;
  return (
    <foreignObject x={node.x - fw / 2} y={node.y - NODE_R - 4} width={fw} height={fh}>
      <div onClick={onClick}
        className="flex flex-col items-center cursor-pointer group select-none"
        style={{ width: fw }}>
        <div className="relative">
          <Avatar style={{ width: size, height: size }}
            className={`shadow-md transition-transform duration-150 group-hover:scale-110 ${
              isMe
                ? "ring-4 ring-primary ring-offset-3 ring-offset-[#F5EFE6]"
                : dead
                  ? "ring-2 ring-muted-foreground/20 ring-offset-1 opacity-70"
                  : "ring-2 ring-border/50 ring-offset-1 ring-offset-[#F5EFE6]"
            }`}>
            <AvatarImage src={member.profilePhotoUrl ?? undefined} />
            <AvatarFallback className={`font-serif ${
              isMe ? "bg-primary/15 text-primary text-lg" :
              dead ? "bg-muted text-muted-foreground text-xs" :
              "bg-secondary/25 text-foreground/80 text-sm"}`}>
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
              ME
            </span>
          )}
        </div>
        <div className="text-center mt-3.5 px-1">
          <div className={`text-[11px] font-medium leading-tight group-hover:text-primary transition-colors ${
            isMe ? "text-primary font-semibold" : "text-foreground/90"}`}>
            {fullName(member)}
          </div>
          {formatYears(member) && (
            <div className="text-[9px] text-muted-foreground mt-0.5">{formatYears(member)}</div>
          )}
        </div>
      </div>
    </foreignObject>
  );
}

// ── Generation labels ─────────────────────────────────────────────────────────
const GEN_LABELS: Record<number, string> = {
  3: "Great-grandparents", 2: "Grandparents", 1: "Parents",
  0: "Your generation", "-1": "Children", "-2": "Grandchildren",
};
function GenLabels({ nodes, maxGen }: { nodes: LayoutNode[]; maxGen: number }) {
  const gens = [...new Set(nodes.map((n) => n.gen))].sort((a, b) => b - a);
  return (
    <>
      {gens.map((gen) => {
        const label = GEN_LABELS[gen] ?? (gen > 0 ? `Ancestors (+${gen})` : `Descendants (${Math.abs(gen)})`);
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
  const baseClass = "absolute pointer-events-none flex items-center justify-center z-20 transition-opacity duration-300";
  const sideClass: Record<EdgeSide, string> = {
    top: "top-14 left-1/2 -translate-x-1/2",
    bottom: "bottom-20 left-1/2 -translate-x-1/2",
    left: "left-3 top-1/2 -translate-y-1/2",
    right: "right-3 top-1/2 -translate-y-1/2",
  };
  const isVertical = side === "left" || side === "right";
  return (
    <div className={`${baseClass} ${sideClass[side]}`}>
      <div className={`bg-white/80 backdrop-blur-sm border border-border/40 shadow-sm rounded-full px-3 py-1.5 ${isVertical ? "writing-mode-vertical" : ""}`}>
        <p className={`text-[10px] text-muted-foreground font-medium whitespace-nowrap ${isVertical ? "[writing-mode:vertical-lr] rotate-180" : ""}`}>
          No more records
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

  // Pan/zoom state
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const isPanning = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const lastPinchDist = useRef<number | null>(null);
  const centered = useRef(false);

  // Edge visibility
  const [edges, setEdges] = useState({ top: false, bottom: false, left: false, right: false });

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
    if (!meMember || !members.length) return null;
    return buildLayout(meMember.id, members, relationships);
  }, [meMember, members, relationships]);

  const nodeMap = useMemo(
    () => new Map(layout?.nodes.map((n) => [n.member.id, n]) ?? []),
    [layout],
  );

  const meNode = layout?.nodes.find((n) => n.isMe);

  // ── Center ME on initial load ─────────────────────────────────────────────
  const centerOnMe = useCallback(() => {
    if (!meNode || !containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;
    setPan({
      x: W / 2 - meNode.x * scale,
      y: H / 2 - meNode.y * scale,
    });
  }, [meNode, scale]);

  useEffect(() => {
    if (meNode && containerRef.current && !centered.current) {
      centered.current = true;
      const { clientWidth: W, clientHeight: H } = containerRef.current;
      const s = 1;
      setScale(s);
      setPan({ x: W / 2 - meNode.x * s, y: H / 2 - meNode.y * s });
    }
  }, [meNode]);

  // ── Check edges ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!layout || !containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;
    const THRESHOLD = 60;
    // Tree bounds in screen coords
    const treeLeft = pan.x;
    const treeTop = pan.y;
    const treeRight = pan.x + layout.treeW * scale;
    const treeBottom = pan.y + layout.treeH * scale;

    setEdges({
      top: treeTop > THRESHOLD,
      bottom: treeBottom < H - THRESHOLD,
      left: treeLeft > THRESHOLD,
      right: treeRight < W - THRESHOLD,
    });
  }, [pan, scale, layout]);

  // ── Mouse events ───────────────────────────────────────────────────────────
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Ignore clicks on foreignObject children (member cards)
    if ((e.target as HTMLElement).closest?.("foreignObject")) return;
    isPanning.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
  }, []);

  const handleMouseUp = useCallback(() => { isPanning.current = false; }, []);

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
    if (e.touches.length === 1) {
      isPanning.current = true;
      lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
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
      const dx = e.touches[0].clientX - lastMouse.current.x;
      const dy = e.touches[0].clientY - lastMouse.current.y;
      lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
    } else if (e.touches.length === 2 && lastPinchDist.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const delta = dist / lastPinchDist.current;
      lastPinchDist.current = dist;
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const rect = containerRef.current!.getBoundingClientRect();
      const cmx = mx - rect.left;
      const cmy = my - rect.top;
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
  }, []);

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

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loadingFamilies || loadingMembers || loadingRels) {
    return (
      <div className="h-full flex items-center justify-center bg-[#F5EFE6]">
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
        <button onClick={() => setLocation("/setup")}
          className="bg-primary text-primary-foreground px-8 py-3 rounded-xl font-medium hover:bg-primary/90 transition-colors">
          Create Family
        </button>
      </div>
    );
  }

  // ── Canvas render ──────────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-full flex flex-col bg-[#F5EFE6]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#F5EFE6]/95 backdrop-blur-sm border-b border-border/25 flex-shrink-0 z-10">
        <p className="text-xs text-muted-foreground/70 uppercase tracking-widest font-medium">
          {families?.[0]?.name}
        </p>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-muted-foreground/60">
            <span className="inline-flex items-center gap-1">
              <Heart className="w-2.5 h-2.5 text-rose-300 fill-rose-200" /> Spouse
            </span>
            <span className="w-px h-3 bg-border/40" />
            <span>Parent / child</span>
          </div>
          <button onClick={() => setLocation("/settings")}
            className="p-1.5 rounded-lg hover:bg-black/5 text-muted-foreground transition-colors">
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pan/zoom canvas */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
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
        {/* Background dots */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
          <defs>
            <pattern id="bg-dots" x={pan.x % 28} y={pan.y % 28} width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#C8B89A" opacity="0.22" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#bg-dots)" />
        </svg>

        {/* Tree canvas — transformed */}
        {layout && (
          <div
            style={{
              position: "absolute",
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: "0 0",
              willChange: "transform",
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
              {layout.nodes.map((node) => (
                <MemberNode
                  key={node.member.id}
                  node={node}
                  onClick={() => setLocation(`/people/${node.member.id}`)}
                />
              ))}
            </svg>
          </div>
        )}

        {/* "No more records" edge indicators */}
        <EdgeIndicator side="top" visible={edges.top} />
        <EdgeIndicator side="bottom" visible={edges.bottom} />
        <EdgeIndicator side="left" visible={edges.left} />
        <EdgeIndicator side="right" visible={edges.right} />

        {/* Zoom controls */}
        <ZoomControls
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onCenter={centerOnMe}
          scale={scale}
        />

        {/* Hint pill (fades after first interaction) */}
        {meNode && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-none">
            <div className="bg-white/70 backdrop-blur-sm border border-border/30 rounded-full px-3 py-1.5 shadow-sm">
              <p className="text-[10px] text-muted-foreground/60 whitespace-nowrap">
                Drag to pan · Pinch or scroll to zoom
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
