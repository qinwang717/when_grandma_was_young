import { useRoute, Link } from "wouter";
import { useGetFamilyMember, useListFamilies, useListMemberMemories } from "@workspace/api-client-react";
import { ArrowLeft, MapPin, Calendar, Briefcase, BookOpen } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function MemberProfile() {
  const [, params] = useRoute("/people/:memberId");
  const memberId = params?.memberId ? parseInt(params.memberId) : 0;
  
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: member, isLoading: loadingMember } = useGetFamilyMember(activeFamilyId || 0, memberId, {
    query: { enabled: !!activeFamilyId && !!memberId, queryKey: ['member', activeFamilyId, memberId] }
  });

  const { data: memories = [], isLoading: loadingMemories } = useListMemberMemories(activeFamilyId || 0, memberId, {
    query: { enabled: !!activeFamilyId && !!memberId, queryKey: ['memberMemories', activeFamilyId, memberId] }
  });

  if (loadingMember) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
      </div>
    );
  }

  if (!member) {
    return <div className="p-8 text-center text-muted-foreground">Member not found</div>;
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="h-48 md:h-64 bg-primary/10 relative">
        <Link href="/people">
          <Button variant="ghost" size="icon" className="absolute top-4 left-4 bg-background/50 backdrop-blur-sm rounded-full hover:bg-background/80">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
      </div>

      <div className="max-w-3xl mx-auto px-6 relative -mt-20">
        <div className="flex flex-col items-center mb-8">
          <Avatar className="w-40 h-40 border-4 border-background shadow-lg mb-4">
            <AvatarImage src={member.profilePhotoUrl || undefined} className="object-cover" />
            <AvatarFallback className="text-4xl bg-primary/20 text-primary font-serif">
              {member.firstName?.[0]}{member.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <h1 className="text-3xl font-serif font-bold text-foreground text-center">
            {member.firstName} {member.lastName}
          </h1>
          {member.nickname && (
            <p className="text-lg text-muted-foreground italic mt-1">"{member.nickname}"</p>
          )}
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/60 mb-8 space-y-4">
          <h2 className="font-serif text-xl font-medium mb-4 border-b border-border/50 pb-2">Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start space-x-3 text-muted-foreground">
              <Calendar className="w-5 h-5 mt-0.5 text-primary/60" />
              <div>
                <p className="font-medium text-foreground text-sm">Dates</p>
                <p className="text-sm">
                  {member.birthday ? new Date(member.birthday).toLocaleDateString() : 'Unknown'}
                  {" - "}
                  {member.deathDate ? new Date(member.deathDate).toLocaleDateString() : 'Present'}
                </p>
              </div>
            </div>
            
            {(member.hometown || member.currentLocation) && (
              <div className="flex items-start space-x-3 text-muted-foreground">
                <MapPin className="w-5 h-5 mt-0.5 text-primary/60" />
                <div>
                  <p className="font-medium text-foreground text-sm">Locations</p>
                  <p className="text-sm">
                    {member.hometown && <span>From: {member.hometown}<br/></span>}
                    {member.currentLocation && <span>Lives: {member.currentLocation}</span>}
                  </p>
                </div>
              </div>
            )}
            
            {member.occupation && (
              <div className="flex items-start space-x-3 text-muted-foreground">
                <Briefcase className="w-5 h-5 mt-0.5 text-primary/60" />
                <div>
                  <p className="font-medium text-foreground text-sm">Occupation</p>
                  <p className="text-sm">{member.occupation}</p>
                </div>
              </div>
            )}
          </div>

          {member.bio && (
            <div className="pt-4 mt-4 border-t border-border/50">
              <p className="font-medium text-foreground text-sm mb-2">About</p>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{member.bio}</p>
            </div>
          )}
        </div>

        <div>
          <h2 className="text-2xl font-serif font-bold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            Memories ({memories.length})
          </h2>
          
          {loadingMemories ? (
             <div className="flex justify-center p-8"><div className="w-6 h-6 rounded-full border-3 border-primary border-t-transparent animate-spin"></div></div>
          ) : memories.length > 0 ? (
            <div className="space-y-4">
              {memories.map(memory => (
                <Link key={memory.id} href={`/memories/${memory.id}`}>
                  <div className="bg-card p-4 rounded-xl border border-border/50 hover:bg-muted/30 cursor-pointer shadow-sm">
                    <div className="text-xs text-muted-foreground mb-1 capitalize">{memory.type.replace('_', ' ')} • {memory.date ? new Date(memory.date).getFullYear() : 'Unknown Date'}</div>
                    <div className="font-medium text-lg font-serif mb-1">{memory.title}</div>
                    <div className="text-sm text-muted-foreground line-clamp-2">{memory.content}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-card/50 rounded-2xl border border-dashed border-border">
              <p className="text-muted-foreground mb-4">No memories added for {member.firstName} yet.</p>
              <Link href="/memories/new">
                <Button variant="outline">Add a Memory</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
