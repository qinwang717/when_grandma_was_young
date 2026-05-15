import { useRoute, Link } from "wouter";
import { useGetMemory, useListFamilies, useListFamilyMembers } from "@/lib/local-hooks";
import { ArrowLeft, Calendar, MapPin, Tag } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function MemoryDetail() {
  const [, params] = useRoute("/memories/:memoryId");
  const memoryId = params?.memoryId ? parseInt(params.memoryId) : 0;
  
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const formatMemoryType = (type: string) => {
    switch (type) {
      case 'photo': return '照片';
      case 'story': return '故事';
      case 'audio_note': return '语音';
      case 'fact': return '事实';
      case 'quote': return '一句话';
      default: return type.replace('_', ' ');
    }
  };

  const formatSource = (source: string) => {
    switch (source) {
      case 'first_hand': return '亲身经历';
      case 'heard_from': return '听别人说';
      case 'unsure': return '不确定';
      default: return source.replace('_', ' ');
    }
  };

  const { data: memory, isLoading } = useGetMemory(activeFamilyId || 0, memoryId, {
    query: { enabled: !!activeFamilyId && !!memoryId, queryKey: ['memory', activeFamilyId, memoryId] }
  });

  const { data: members = [] } = useListFamilyMembers(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['members', activeFamilyId] }
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
      </div>
    );
  }

  if (!memory) {
    return <div className="p-8 text-center text-muted-foreground">没有找到这段记忆</div>;
  }

  const relatedMembersData = members.filter(m => memory.relatedMemberIds?.includes(m.id));

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="sticky top-0 bg-background/80 backdrop-blur-md z-10 border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/memories">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <span className="font-serif font-medium truncate max-w-[200px] md:max-w-md">{memory.title}</span>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-4 md:p-8">
        
        {memory.mediaUrls && memory.mediaUrls.length > 0 && (
          <div className="w-full rounded-2xl overflow-hidden mb-8 shadow-md">
            <img src={memory.mediaUrls[0]} alt="记忆照片" className="w-full h-auto max-h-[60vh] object-cover" />
          </div>
        )}

        <div className="mb-6">
          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant="secondary" className="capitalize">{formatMemoryType(memory.type)}</Badge>
            <Badge variant="outline" className="capitalize">{formatSource(memory.source)}</Badge>
          </div>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4 leading-tight">{memory.title}</h1>
          
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground border-y border-border/50 py-4 mb-8">
            {memory.date && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary/60" />
                {new Date(memory.date).toLocaleDateString()}
              </div>
            )}
            {memory.location && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary/60" />
                {memory.location}
              </div>
            )}
            <div className="flex items-center gap-2">
              <Avatar className="w-5 h-5">
                <AvatarFallback className="text-[8px] bg-primary/10 text-primary">{memory.createdByName?.[0]}</AvatarFallback>
              </Avatar>
              由 {memory.createdByName || '某位家人'} 添加
            </div>
          </div>
        </div>

        {memory.content && (
          <div className="prose prose-stone dark:prose-invert max-w-none mb-12 text-lg leading-relaxed font-serif text-foreground/90 whitespace-pre-wrap">
            {memory.content}
          </div>
        )}

        {relatedMembersData.length > 0 && (
          <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/60 mb-8">
            <h3 className="font-serif font-medium text-lg mb-4">这段记忆里的人</h3>
            <div className="flex flex-wrap gap-3">
              {relatedMembersData.map(member => (
                <Link key={member.id} href={`/people/${member.id}`}>
                  <div className="flex items-center gap-3 bg-background border border-border/50 rounded-full p-1.5 pr-4 hover:bg-muted/50 cursor-pointer transition-colors">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={member.profilePhotoUrl || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-serif">{member.firstName?.[0]}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{member.firstName} {member.lastName}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {memory.tags && memory.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Tag className="w-4 h-4 text-muted-foreground mr-1" />
            {memory.tags.map(tag => (
              <Badge key={tag} variant="secondary" className="bg-muted text-muted-foreground font-normal">#{tag}</Badge>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
