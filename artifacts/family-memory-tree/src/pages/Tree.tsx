import { useListFamilies, useListFamilyMembers, useListRelationships } from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { useMemo } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart } from "lucide-react";

export default function Tree() {
  const { user } = useUser();
  const { data: families, isLoading: loadingFamilies } = useListFamilies();
  
  const activeFamilyId = families?.[0]?.id;

  const { data: members = [], isLoading: loadingMembers } = useListFamilyMembers(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['members', activeFamilyId] }
  });

  const { data: relationships = [], isLoading: loadingRels } = useListRelationships(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['relationships', activeFamilyId] }
  });

  if (loadingFamilies || loadingMembers || loadingRels) {
    return (
      <div className="p-8 h-[80vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
        <p className="text-muted-foreground font-serif">Unfolding the tree...</p>
      </div>
    );
  }

  if (!families || families.length === 0) {
    return (
      <div className="p-8 max-w-md mx-auto text-center mt-20">
        <h2 className="text-2xl font-serif mb-4">Welcome to Memory Tree</h2>
        <p className="text-muted-foreground mb-8">Let's start your family archive by creating your family space.</p>
        <button className="bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium shadow-sm hover:bg-primary/90">
          Create Family
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] md:h-screen overflow-auto bg-[#F9F7F1]">
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\\"20\\" height=\\"20\\" viewBox=\\"0 0 20 20\\" xmlns=\\"http://www.w3.org/2000/svg\\"%3E%3Cg fill=\\"%23000000\\" fill-opacity=\\"1\\" fill-rule=\\"evenodd\\"%3E%3Ccircle cx=\\"3\\" cy=\\"3\\" r=\\"3\\"/>%3Ccircle cx=\\"13\\" cy=\\"13\\" r=\\"3\\"/>%3C/g%3E%3C/svg%3E")' }}></div>
      
      <div className="min-w-max min-h-max p-20 flex flex-col items-center justify-center gap-16 relative">
        <div className="text-center mb-8 absolute top-8 text-sm text-muted-foreground uppercase tracking-widest font-medium opacity-50">
          Scroll up for Ancestors
        </div>

        {/* Decorative central line */}
        <div className="absolute top-20 bottom-20 left-1/2 w-px bg-border/50 border-dashed border-l border-border -z-10"></div>

        {/* Tree content placeholder - In a real app this would use D3 or complex CSS grids based on relationships */}
        
        {members.length === 0 ? (
          <div className="text-center bg-white/80 backdrop-blur p-8 rounded-2xl border border-border shadow-sm max-w-sm">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">🌱</span>
            </div>
            <h3 className="font-serif text-xl mb-2">The seed is planted</h3>
            <p className="text-muted-foreground text-sm mb-6">Add yourself and your family members to start growing your tree.</p>
            <button className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium">Add Person</button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-16">
            {members.map(member => (
              <div key={member.id} className="flex flex-col items-center bg-card p-4 rounded-xl shadow-sm border border-border/60">
                <Avatar className="w-20 h-20 border-4 border-background shadow-md">
                  <AvatarImage src={member.profilePhotoUrl || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xl font-serif">
                    {member.firstName?.[0]}{member.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="mt-3 text-center">
                  <div className="font-serif font-medium text-lg">{member.firstName} {member.lastName}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {member.birthday ? new Date(member.birthday).getFullYear() : "?"} - {member.deathDate ? new Date(member.deathDate).getFullYear() : "Present"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-center mt-8 absolute bottom-8 text-sm text-muted-foreground uppercase tracking-widest font-medium opacity-50">
          Scroll down for Descendants
        </div>
      </div>
    </div>
  );
}
