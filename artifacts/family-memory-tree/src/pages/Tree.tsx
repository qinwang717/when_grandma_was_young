import { useMemo, useState } from "react";
import {
  useListFamilies,
  useListFamilyMembers,
  useListRelationships,
  useGetMe,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChevronUp, ChevronDown, Heart, Settings } from "lucide-react";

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
  occupation?: string | null;
};

type Rel = {
  id: number;
  fromMemberId: number;
  toMemberId: number;
  type: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function getYear(d?: string | null): string | null {
  if (!d) return null;
  const y = d.slice(0, 4);
  return /^\d{4}$/.test(y) ? y : null;
}

function formatYears(m: Member): string {
  const b = getYear(m.birthday);
  const d = getYear(m.deathDate);
  if (!b) return "";
  return d ? `${b} – ${d}` : `${b} –`;
}

function fullName(m: Member) {
  return `${m.firstName} ${m.lastName}`.trim();
}

function initials(m: Member) {
  return `${m.firstName?.[0] ?? ""}${m.lastName?.[0] ?? ""}`.toUpperCase();
}

// ── Tree algorithm ────────────────────────────────────────────────────────────
// Returns ancestor rows from OLDEST (index 0) → closest to ME (last)
// Each row contains 1 or 2 members (the parent pair).
function buildAncestorRows(
  meId: number,
  members: Member[],
  rels: Rel[],
): Member[][] {
  const rows: Member[][] = [];
  const byId = new Map(members.map((m) => [m.id, m]));
  let currentId = meId;
  const visited = new Set<number>();

  while (!visited.has(currentId)) {
    visited.add(currentId);
    const parentRels = rels.filter(
      (r) => r.type === "parent" && r.toMemberId === currentId,
    );
    if (parentRels.length === 0) break;

    const parents = parentRels
      .map((r) => byId.get(r.fromMemberId))
      .filter(Boolean) as Member[];
    if (parents.length === 0) break;

    rows.push(parents);
    currentId = parents[0].id;
  }

  return rows.reverse();
}

// Returns first-generation descendant groups
function buildDescendantRows(
  meId: number,
  members: Member[],
  rels: Rel[],
): Member[][] {
  const byId = new Map(members.map((m) => [m.id, m]));
  const childRels = rels.filter(
    (r) => r.type === "parent" && r.fromMemberId === meId,
  );
  const children = childRels
    .map((r) => byId.get(r.toMemberId))
    .filter(Boolean) as Member[];
  return children.length > 0 ? [children] : [];
}

// ── Avatar node ───────────────────────────────────────────────────────────────
function PersonNode({
  member,
  isMe = false,
  size = "md",
  onClick,
}: {
  member: Member;
  isMe?: boolean;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
}) {
  const isDead = !!member.deathDate;
  const sizeMap = {
    sm: "w-16 h-16",
    md: "w-20 h-20",
    lg: "w-24 h-24",
  };
  const ringClass = isMe
    ? "ring-4 ring-primary ring-offset-2 ring-offset-background"
    : isDead
      ? "ring-2 ring-muted-foreground/30 ring-offset-1"
      : "ring-2 ring-border ring-offset-1 ring-offset-background";

  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 group cursor-pointer"
    >
      <div className="relative">
        <Avatar
          className={`${sizeMap[size]} ${ringClass} shadow-md transition-transform group-hover:scale-105`}
        >
          <AvatarImage src={member.profilePhotoUrl ?? undefined} />
          <AvatarFallback
            className={`font-serif text-lg ${isMe ? "bg-primary/15 text-primary" : isDead ? "bg-muted text-muted-foreground" : "bg-secondary/40 text-foreground"}`}
          >
            {initials(member)}
          </AvatarFallback>
        </Avatar>
        {isDead && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-muted rounded-full border border-background flex items-center justify-center">
            <span className="text-[8px] text-muted-foreground">†</span>
          </span>
        )}
      </div>

      <div className="text-center max-w-[90px]">
        <div
          className={`text-xs font-medium leading-tight ${isMe ? "text-primary" : "text-foreground"} group-hover:text-primary transition-colors`}
        >
          {fullName(member)}
        </div>
        {formatYears(member) && (
          <div className="text-[10px] text-muted-foreground mt-0.5">
            {formatYears(member)}
          </div>
        )}
      </div>
    </button>
  );
}

// ── Relationship label above a couple ─────────────────────────────────────────
const GENERATION_LABELS: Record<number, string> = {
  3: "Great-grandparents",
  2: "Grandparents",
  1: "Parents",
};

// ── Generation row (1 or 2 members, optional heart) ───────────────────────────
function GenerationRow({
  members,
  label,
  onMemberClick,
}: {
  members: Member[];
  label?: string;
  onMemberClick: (id: number) => void;
}) {
  const [a, b] = members;
  return (
    <div className="flex flex-col items-center gap-2">
      {label && (
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60 font-medium">
          {label}
        </span>
      )}
      <div className="flex items-center gap-4">
        {a && (
          <PersonNode
            member={a}
            onClick={() => onMemberClick(a.id)}
          />
        )}
        {b && (
          <>
            <Heart className="w-4 h-4 text-rose-400 fill-rose-300 flex-shrink-0" />
            <PersonNode
              member={b}
              onClick={() => onMemberClick(b.id)}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ── Connector line between rows ───────────────────────────────────────────────
function Connector({ dashed = false }: { dashed?: boolean }) {
  return (
    <div className="flex justify-center">
      <div
        className={`w-px h-10 ${dashed ? "border-l-2 border-dashed border-muted-foreground/20" : "bg-muted-foreground/20"}`}
      />
    </div>
  );
}

// ── Main Tree page ────────────────────────────────────────────────────────────
export default function Tree() {
  const [, setLocation] = useLocation();
  const [showTooltip, setShowTooltip] = useState(true);

  const { data: me } = useGetMe();
  const { data: families, isLoading: loadingFamilies } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: members = [], isLoading: loadingMembers } =
    useListFamilyMembers(activeFamilyId || 0, {
      query: { enabled: !!activeFamilyId, queryKey: ["members", activeFamilyId] },
    });

  const { data: relationships = [], isLoading: loadingRels } =
    useListRelationships(activeFamilyId || 0, {
      query: { enabled: !!activeFamilyId, queryKey: ["relationships", activeFamilyId] },
    });

  const meMember = useMemo(
    () => members.find((m) => m.linkedUserId === me?.id),
    [members, me],
  );

  const ancestorRows = useMemo(() => {
    if (!meMember) return [];
    return buildAncestorRows(meMember.id, members, relationships);
  }, [meMember, members, relationships]);

  const descendantRows = useMemo(() => {
    if (!meMember) return [];
    return buildDescendantRows(meMember.id, members, relationships);
  }, [meMember, members, relationships]);

  const handleMemberClick = (id: number) => setLocation(`/people/${id}`);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loadingFamilies || loadingMembers || loadingRels) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-muted-foreground font-serif text-sm">
            Unfolding the tree...
          </p>
        </div>
      </div>
    );
  }

  // ── No family ──────────────────────────────────────────────────────────────
  if (!families || families.length === 0) {
    return (
      <div className="p-8 max-w-md mx-auto text-center mt-20">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg
            viewBox="0 0 80 80"
            className="w-10 h-10 text-primary"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="40" cy="20" r="10" />
            <circle cx="20" cy="55" r="8" />
            <circle cx="60" cy="55" r="8" />
            <line x1="40" y1="30" x2="30" y2="47" />
            <line x1="40" y1="30" x2="50" y2="47" />
          </svg>
        </div>
        <h2 className="text-2xl font-serif font-bold mb-3">
          Start your family archive
        </h2>
        <p className="text-muted-foreground mb-8 leading-relaxed text-sm">
          Create your family space to begin preserving stories, photos, and
          memories across generations.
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

  // ── No ME found ────────────────────────────────────────────────────────────
  if (!meMember && members.length > 0) {
    return (
      <div className="p-8 max-w-md mx-auto text-center mt-16">
        <div className="w-16 h-16 bg-secondary/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg
            viewBox="0 0 40 40"
            className="w-8 h-8 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <circle cx="20" cy="14" r="6" />
            <path d="M6 36c0-7.73 6.27-14 14-14s14 6.27 14 14" />
          </svg>
        </div>
        <h3 className="font-serif text-xl mb-2">Where are you in the tree?</h3>
        <p className="text-muted-foreground text-sm mb-6">
          Link your account to a family member so the tree knows your
          perspective.
        </p>
        <button
          onClick={() => setLocation("/people")}
          className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Go to People
        </button>
      </div>
    );
  }

  // ── Tree view ──────────────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-full overflow-auto bg-[#F8F4EF]">
      {/* Subtle texture overlay */}
      <div
        className="absolute inset-0 opacity-[0.025] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle, #8B7355 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Header toolbar */}
      <div className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-[#F8F4EF]/90 backdrop-blur-sm border-b border-border/30">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">
            {families?.[0]?.name}
          </p>
        </div>
        <button
          onClick={() => setLocation("/settings")}
          className="p-2 rounded-lg hover:bg-black/5 text-muted-foreground transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Left generation labels */}
      <div className="fixed left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-8 pointer-events-none select-none">
        <div className="flex flex-col items-center gap-1 opacity-40">
          <ChevronUp className="w-3 h-3 text-muted-foreground" />
          <span
            className="text-[9px] uppercase tracking-widest text-muted-foreground font-medium"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            Older Generations
          </span>
        </div>
        <div className="w-px h-16 bg-muted-foreground/15" />
        <div className="w-2 h-2 rounded-full bg-primary/30" />
        <div className="w-px h-16 bg-muted-foreground/15" />
        <div className="flex flex-col items-center gap-1 opacity-40">
          <span
            className="text-[9px] uppercase tracking-widest text-muted-foreground font-medium"
            style={{ writingMode: "vertical-rl" }}
          >
            Younger Generations
          </span>
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        </div>
      </div>

      {/* Main tree column */}
      <div className="flex flex-col items-center py-8 px-4 gap-0 min-h-full">

        {/* Top scroll hint */}
        {ancestorRows.length > 0 && (
          <div className="flex flex-col items-center gap-1 mb-6 opacity-50">
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground text-center leading-snug">
              Scroll up to see<br />previous generations
            </p>
          </div>
        )}

        {/* Ancestor rows (oldest → closest to ME) */}
        {ancestorRows.map((row, i) => {
          const generationLevel = ancestorRows.length - i;
          const label = GENERATION_LABELS[generationLevel];
          return (
            <div key={i} className="flex flex-col items-center w-full">
              <GenerationRow
                members={row}
                label={label}
                onMemberClick={handleMemberClick}
              />
              <Connector />
            </div>
          );
        })}

        {/* ME node */}
        {meMember && (
          <div className="relative flex flex-col items-center">
            <button
              onClick={() => handleMemberClick(meMember.id)}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="relative">
                <Avatar className="w-28 h-28 ring-4 ring-primary ring-offset-4 ring-offset-[#F8F4EF] shadow-xl transition-transform group-hover:scale-105">
                  <AvatarImage src={meMember.profilePhotoUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/15 text-primary text-2xl font-serif">
                    {initials(meMember)}
                  </AvatarFallback>
                </Avatar>
              </div>

              <div className="text-center">
                <div className="inline-block bg-primary text-primary-foreground text-[10px] font-bold px-2.5 py-0.5 rounded-full mb-1 tracking-wide">
                  ME
                </div>
                <div className="text-sm font-serif font-semibold text-foreground group-hover:text-primary transition-colors">
                  {fullName(meMember)}
                </div>
                {formatYears(meMember) && (
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {formatYears(meMember)}
                  </div>
                )}
              </div>
            </button>

            {/* Tooltip */}
            {showTooltip && (
              <div className="absolute left-[calc(100%+16px)] top-4 bg-white rounded-2xl shadow-lg border border-border/40 px-4 py-3 w-44 z-10">
                <button
                  onClick={() => setShowTooltip(false)}
                  className="absolute top-2 right-2 text-muted-foreground/50 hover:text-muted-foreground text-xs leading-none"
                >
                  ×
                </button>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-300" />
                  <span className="text-xs font-medium text-foreground">
                    This is you.
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Your perspective.<br />Your memories.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Descendant rows */}
        {descendantRows.map((row, i) => (
          <div key={i} className="flex flex-col items-center w-full">
            <Connector />
            <div className="flex flex-col items-center gap-2">
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60 font-medium">
                {i === 0 ? "Children" : ""}
              </span>
              <div className="flex items-center gap-6 flex-wrap justify-center">
                {row.map((member, j) => (
                  <div key={member.id} className="flex items-center gap-4">
                    {j > 0 && (
                      <span className="text-muted-foreground/30 text-lg font-light">
                        ···
                      </span>
                    )}
                    <PersonNode
                      member={member}
                      onClick={() => handleMemberClick(member.id)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}

        {/* Bottom scroll hint */}
        {descendantRows.length > 0 && (
          <div className="flex flex-col items-center gap-1 mt-6 opacity-50">
            <p className="text-[10px] text-muted-foreground text-center leading-snug">
              Scroll down to see<br />younger generations
            </p>
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          </div>
        )}

        {/* Empty state when no relationships */}
        {members.length > 0 && ancestorRows.length === 0 && descendantRows.length === 0 && (
          <div className="mt-8 bg-white/70 rounded-2xl border border-border/40 p-6 text-center max-w-xs">
            <p className="text-sm text-muted-foreground leading-relaxed">
              No relationships found. Add parent and child connections to grow
              your tree.
            </p>
            <button
              onClick={() => setLocation("/people")}
              className="mt-4 text-sm text-primary font-medium hover:underline"
            >
              Go to People
            </button>
          </div>
        )}

        <div className="h-16" />
      </div>
    </div>
  );
}
