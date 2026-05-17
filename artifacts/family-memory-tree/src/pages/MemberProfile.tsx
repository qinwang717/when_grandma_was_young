import { useRoute, Link } from "wouter";
import { useGetFamilyMember, useListFamilies, useListMemberMemories } from "@/lib/local-hooks";
import {
  ArrowLeft, MapPin, Calendar, Briefcase, BookOpen, Globe, GraduationCap,
  Heart, Tag, User, Clock, Languages, Home, Navigation,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const EMPTY = <span className="text-muted-foreground/40 italic">—</span>;

const val = (v: string | null | undefined) =>
  v ? <span className="text-sm text-foreground leading-relaxed">{v}</span> : EMPTY;

export default function MemberProfile() {
  const [, params] = useRoute("/people/:memberId");
  const memberId = params?.memberId ? parseInt(params.memberId) : 0;

  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: member, isLoading: loadingMember } = useGetFamilyMember(activeFamilyId || 0, memberId, {
    query: { enabled: !!activeFamilyId && !!memberId, queryKey: ["member", activeFamilyId, memberId] },
  });

  const { data: memories = [], isLoading: loadingMemories } = useListMemberMemories(activeFamilyId || 0, memberId, {
    query: { enabled: !!activeFamilyId && !!memberId, queryKey: ["memberMemories", activeFamilyId, memberId] },
  });

  const formatMemoryType = (type: string) => {
    switch (type) {
      case "photo": return "照片";
      case "story": return "故事";
      case "audio_note": return "语音";
      case "fact": return "事实";
      case "quote": return "一句话";
      default: return type.replace("_", " ");
    }
  };

  if (loadingMember) {
    return (
      <div className="flex  items-center min-h-screen overflow-y-auto pt-20 pb-10 ">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!member) {
    return <div className="p-8 text-center text-muted-foreground">没有找到这位家人</div>;
  }

  const fullName = `${member.firstName} ${member.lastName}`.trim();
  const birthYear = member.birthday ? new Date(member.birthday).getFullYear() : null;
  const deathYear = member.deathDate ? new Date(member.deathDate).getFullYear() : null;
  const lifespan = birthYear ? (deathYear ? `${birthYear} – ${deathYear}` : `${birthYear} – 至今`) : null;
  const isDeceased = !!member.deathDate;

  // ── Reusable layout pieces ──────────────────────────────────────────────────
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/60 mb-5">
      <h2 className="font-serif text-lg font-semibold mb-4 pb-2 border-b border-border/50 text-foreground">
        {title}
      </h2>
      {children}
    </div>
  );

  // Always-visible row — shows "—" when value is missing
  const Row = ({
    icon: Icon,
    label,
    children,
  }: {
    icon: React.ElementType;
    label: string;
    children: React.ReactNode;
  }) => (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 mt-0.5 text-primary/60 flex-shrink-0" />
      <div>
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium mb-0.5">{label}</p>
        {children}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-y-auto bg-background pt-16 pb-24">
      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <div className="h-44 md:h-56 bg-gradient-to-br from-primary/10 to-amber-100/40 relative">
        <Link href="/people">
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 left-4 bg-background/60 backdrop-blur-sm rounded-full hover:bg-background/90"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        {isDeceased && (
          <span className="absolute top-4 right-4 bg-background/60 backdrop-blur-sm text-xs text-muted-foreground px-3 py-1 rounded-full border border-border/40">
            已故
          </span>
        )}
      </div>

      <div className="max-w-2xl min-h-screen overflow-y-auto mx-auto mt-10">
        {/* ── Avatar + name ───────────────────────────────────────────────────── */}
        <div className="flex flex-col items-center mb-8 mt-10">
        <Avatar className="relative !h-96 !w-96 shrink-0 rounded-full overflow-hidden border-4 border-background shadow-xl mb-4 mt-4">
          <AvatarImage
            src={member.profilePhotoUrl || undefined}
            className="h-full w-full rounded-full object-cover"
          />
          <AvatarFallback className="h-full w-full rounded-full bg-primary/15 text-primary font-serif flex items-center justify-center text-5xl leading-none">
            {member.firstName?.[0]}{member.lastName?.[0]}
          </AvatarFallback>
        </Avatar>
          <h1 className="text-3xl font-serif font-bold text-foreground text-center">{fullName}</h1>
          {member.nickname && (
            <p className="text-base text-muted-foreground italic mt-1">"{member.nickname}"</p>
          )}
          {member.familyTitle && (
            <span className="mt-2 text-xs font-semibold px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              {member.familyTitle}
            </span>
          )}
          {lifespan && <p className="mt-2 text-sm text-muted-foreground">{lifespan}</p>}
        </div>

        {/* ── 身份信息 ─────────────────────────────────────────────────────────── */}
        <Section title="身份信息">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Row icon={User} label="正式全名">
              {val(fullName || null)}
            </Row>
            <Row icon={User} label="常用名 / 昵称">
              {val(member.nickname)}
            </Row>
            <Row icon={User} label="家庭称谓">
              {val(member.familyTitle)}
            </Row>
            <Row icon={User} label="视角专属称呼">
              {val(member.povSpecificNickname)}
            </Row>
            <Row icon={User} label="性别">
              {val(member.genderIdentity)}
            </Row>
            <Row icon={User} label="其他名字">
              {(member.alternativeNames ?? []).length > 0
                ? <span className="text-sm text-foreground">{member.alternativeNames!.join("、")}</span>
                : EMPTY}
            </Row>
            <Row icon={Languages} label="语言">
              {val(member.languages)}
            </Row>
          </div>
        </Section>

        {/* ── 日期 ─────────────────────────────────────────────────────────────── */}
        <Section title="日期">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Row icon={Calendar} label="公历生日">
              {val(member.birthday ? new Date(member.birthday).toLocaleDateString("zh-CN") : null)}
            </Row>
            <Row icon={Calendar} label="农历生日">
              {val(member.lunarBirthday)}
            </Row>
            <Row icon={Calendar} label="忌日">
              {val(member.deathDate ? new Date(member.deathDate).toLocaleDateString("zh-CN") : null)}
            </Row>
          </div>
        </Section>

        {/* ── 地方与迁徙 ───────────────────────────────────────────────────────── */}
        <Section title="地方与迁徙">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Row icon={MapPin} label="出生地">
              {val(member.placeOfBirth)}
            </Row>
            <Row icon={Home} label="家乡">
              {val(member.hometown)}
            </Row>
            <Row icon={Globe} label="现居地">
              {val(member.currentLocation || member.placeOfResidency)}
            </Row>
            <div className="sm:col-span-2">
              <Row icon={Navigation} label="迁徙路线">
                {val(member.migrationRoute)}
              </Row>
            </div>
          </div>
        </Section>

        {/* ── 工作与教育 ───────────────────────────────────────────────────────── */}
        <Section title="工作与教育">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Row icon={Briefcase} label="职业">
              {val(member.occupation)}
            </Row>
            <Row icon={GraduationCap} label="教育经历">
              {val(member.education)}
            </Row>
            <div className="sm:col-span-2">
              <Row icon={Clock} label="重要人生阶段">
                {val(member.importantLifeEra)}
              </Row>
            </div>
          </div>
        </Section>

        {/* ── 关系备注 ─────────────────────────────────────────────────────────── */}
        <Section title="关系备注">
          <div className="space-y-4">
            <Row icon={Heart} label="关系说明">
              {member.relationshipNotes
                ? <span className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{member.relationshipNotes}</span>
                : EMPTY}
            </Row>
          </div>
        </Section>

        {/* ── 简介 / 生平 ──────────────────────────────────────────────────────── */}
        <Section title="简介 / 生平">
          {member.bio
            ? <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{member.bio}</p>
            : <p className="text-sm text-muted-foreground/40 italic">—</p>}
        </Section>

        {/* ── 标签 ─────────────────────────────────────────────────────────────── */}
        <Section title="档案标签">
          {(member.archiveTags ?? []).length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {member.archiveTags!.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-secondary/40 text-secondary-foreground border border-border/50"
                >
                  <Tag className="w-3 h-3" />
                  {tag}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground/40 italic">—</p>
          )}
        </Section>

        {/* ── 私密标记 ─────────────────────────────────────────────────────────── */}
        <Section title="隐私设置">
          <div className="flex items-center gap-2 text-sm">
            <span>{member.isPrivateSensitive ? "🔒" : "🌿"}</span>
            <span className="text-foreground">
              {member.isPrivateSensitive ? "此档案标记为私密，仅家庭管理员可见。" : "此档案对家庭成员公开。"}
            </span>
          </div>
        </Section>

        {/* ── 记忆 ─────────────────────────────────────────────────────────────── */}
        <div>
          <h2 className="text-2xl font-serif font-bold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            记忆（{memories.length}）
          </h2>

          {loadingMemories ? (
            <div className="flex justify-center p-8">
              <div className="w-6 h-6 rounded-full border-[3px] border-primary border-t-transparent animate-spin" />
            </div>
          ) : memories.length > 0 ? (
            <div className="space-y-4">
              {memories.map((memory) => (
                <Link key={memory.id} href={`/memories/${memory.id}`}>
                  <div className="bg-card p-4 rounded-xl border border-border/50 hover:bg-muted/30 cursor-pointer shadow-sm">
                    <div className="text-xs text-muted-foreground mb-1 capitalize">
                      {formatMemoryType(memory.type)} • {memory.date ? new Date(memory.date).getFullYear() : "未知日期"}
                    </div>
                    <div className="font-medium text-lg font-serif mb-1">{memory.title}</div>
                    <div className="text-sm text-muted-foreground line-clamp-2">{memory.content}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-card/50 rounded-2xl border border-dashed border-border">
              <p className="text-muted-foreground mb-4">还没有为 {member.firstName} 添加记忆。</p>
              <Link href="/memories/new">
                <Button variant="outline">记录一段记忆</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
