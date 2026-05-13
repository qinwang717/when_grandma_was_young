import { useListFamilies, useListFamilyMembers, useListRelationships } from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useLocation } from "wouter";

export default function Tree() {
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const { data: families, isLoading: loadingFamilies } = useListFamilies();

  const activeFamilyId = families?.[0]?.id;

  const { data: members = [], isLoading: loadingMembers } = useListFamilyMembers(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ["members", activeFamilyId] }
  });

  const { data: relationships = [], isLoading: loadingRels } = useListRelationships(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ["relationships", activeFamilyId] }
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
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg viewBox="0 0 80 80" className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="40" cy="20" r="10"/>
            <circle cx="20" cy="55" r="8"/>
            <circle cx="60" cy="55" r="8"/>
            <line x1="40" y1="30" x2="30" y2="47"/>
            <line x1="40" y1="30" x2="50" y2="47"/>
          </svg>
        </div>
        <h2 className="text-2xl font-serif font-bold mb-3 text-foreground">Start your family archive</h2>
        <p className="text-muted-foreground mb-8 leading-relaxed">
          Create your family space to begin preserving stories, photos, and memories across generations.
        </p>
        <button
          data-testid="button-create-family"
          onClick={() => setLocation("/setup")}
          className="bg-primary text-primary-foreground px-8 py-3 rounded-xl font-medium shadow-sm hover:bg-primary/90 transition-colors"
        >
          Create Family
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] md:h-screen overflow-auto bg-[#F9F7F1]">
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg width%3D%2220%22 height%3D%2220%22 viewBox%3D%220 0 20 20%22 xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg fill%3D%22%23000000%22 fill-rule%3D%22evenodd%22%3E%3Ccircle cx%3D%223%22 cy%3D%223%22 r%3D%223%22%2F%3E%3Ccircle cx%3D%2213%22 cy%3D%2213%22 r%3D%223%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',
        }}
      />

      <div className="min-w-max min-h-max p-20 flex flex-col items-center justify-center gap-16 relative">
        <p className="text-center absolute top-8 text-sm text-muted-foreground uppercase tracking-widest font-medium opacity-50">
          Scroll up for Ancestors
        </p>

        {/* Decorative central line */}
        <div className="absolute top-20 bottom-20 left-1/2 w-px bg-border/50 border-dashed border-l border-border -z-10" />

        {members.length === 0 ? (
          <div className="text-center bg-white/80 backdrop-blur p-8 rounded-2xl border border-border shadow-sm max-w-sm">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg viewBox="0 0 40 40" className="w-8 h-8 text-primary" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="20" cy="10" r="5"/>
                <line x1="20" y1="15" x2="20" y2="28"/>
                <line x1="20" y1="22" x2="12" y2="30"/>
                <line x1="20" y1="22" x2="28" y2="30"/>
              </svg>
            </div>
            <h3 className="font-serif text-xl mb-2">The seed is planted</h3>
            <p className="text-muted-foreground text-sm mb-6">
              Add yourself and your family members to start growing your tree.
            </p>
            <button
              data-testid="button-add-first-person"
              onClick={() => setLocation("/people")}
              className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Add Person
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-8">
            {members.map((member) => {
              const isMe = member.linkedUserId === Number(user?.publicMetadata?.dbUserId);
              return (
                <button
                  key={member.id}
                  data-testid={`tree-node-member-${member.id}`}
                  onClick={() => setLocation(`/people/${member.id}`)}
                  className="group flex flex-col items-center bg-card p-4 rounded-xl shadow-sm border border-border/60 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer"
                >
                  <div className="relative">
                    <Avatar className="w-20 h-20 border-4 border-background shadow-md">
                      <AvatarImage src={member.profilePhotoUrl || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xl font-serif">
                        {member.firstName?.[0]}{member.lastName?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    {isMe && (
                      <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                        ME
                      </span>
                    )}
                  </div>
                  <div className="mt-3 text-center">
                    <div className="font-serif font-medium text-lg group-hover:text-primary transition-colors">
                      {member.firstName} {member.lastName}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {member.birthday
                        ? new Date(member.birthday).getFullYear()
                        : "?"}{" "}
                      —{" "}
                      {member.deathDate
                        ? new Date(member.deathDate).getFullYear()
                        : "Present"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <p className="text-center absolute bottom-8 text-sm text-muted-foreground uppercase tracking-widest font-medium opacity-50">
          Scroll down for Descendants
        </p>
      </div>
    </div>
  );
}
