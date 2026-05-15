import { useState } from "react";
import { useListFamilies, useListMemories } from "@/lib/local-hooks";
import { Link } from "wouter";
import { Plus, Image as ImageIcon, BookOpen, Mic, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Memories() {
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: memories = [], isLoading } = useListMemories(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['memories', activeFamilyId] }
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'photo': return <ImageIcon className="w-4 h-4" />;
      case 'story': return <BookOpen className="w-4 h-4" />;
      case 'audio_note': return <Mic className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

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

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto min-h-screen relative pb-24">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground mb-2">记忆</h1>
          <p className="text-muted-foreground">那些重要的故事和时刻。</p>
        </div>
        <Link href="/memories/new">
          <Button size="icon" className="rounded-full w-12 h-12 shadow-lg hidden md:flex">
            <Plus className="w-6 h-6" />
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
        </div>
      ) : (
        <div className="space-y-6">
          {memories.map(memory => (
            <Link key={memory.id} href={`/memories/${memory.id}`}>
              <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/60 hover:shadow-md transition-shadow cursor-pointer group">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                    <div className="bg-muted p-1.5 rounded-md text-foreground">
                      {getTypeIcon(memory.type)}
                    </div>
                    <span className="capitalize">{formatMemoryType(memory.type)}</span>
                    <span>•</span>
                    <span>{memory.date ? new Date(memory.date).toLocaleDateString() : new Date(memory.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                
                <h3 className="font-serif text-xl font-medium mb-2 group-hover:text-primary transition-colors">{memory.title}</h3>
                
                {memory.content && (
                  <p className="text-muted-foreground line-clamp-3 mb-4 leading-relaxed">
                    {memory.content}
                  </p>
                )}

                {memory.mediaUrls && memory.mediaUrls.length > 0 && (
                  <div className="h-48 w-full rounded-xl overflow-hidden mb-4 bg-muted">
                    <img src={memory.mediaUrls[0]} alt="记忆照片" className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="flex items-center space-x-2 mt-4 pt-4 border-t border-border/50">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                      {memory.createdByName?.[0] || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs text-muted-foreground">由 {memory.createdByName || "某位家人"} 添加</span>
                </div>
              </div>
            </Link>
          ))}

          {memories.length === 0 && (
            <div className="text-center py-16 px-4 bg-card/50 rounded-2xl border border-dashed border-border">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-8 h-8 text-primary/60" />
              </div>
              <h3 className="font-serif text-xl mb-2">还没有记忆</h3>
              <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                从第一段记忆开始建立你的家庭档案。可以是一段故事、一张照片，或者一个简单的事实。
              </p>
              <Link href="/memories/new">
                <Button>记录第一段记忆</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Mobile FAB */}
      <Link href="/memories/new">
        <Button size="icon" className="fixed bottom-20 right-6 rounded-full w-14 h-14 shadow-xl md:hidden z-40 bg-primary hover:bg-primary/90">
          <Plus className="w-6 h-6 text-primary-foreground" />
        </Button>
      </Link>
    </div>
  );
}
