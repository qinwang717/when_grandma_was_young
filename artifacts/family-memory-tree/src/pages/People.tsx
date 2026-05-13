import { useState } from "react";
import { useListFamilies, useListFamilyMembers } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function People() {
  const [search, setSearch] = useState("");
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: members = [], isLoading } = useListFamilyMembers(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['members', activeFamilyId] }
  });

  const filteredMembers = members.filter(m => 
    `${m.firstName} ${m.lastName} ${m.nickname || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2">Family Members</h1>
        <p className="text-muted-foreground">The people who make up your story.</p>
      </div>

      <div className="relative mb-8">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input 
          className="pl-10 bg-card border-border/60 shadow-sm rounded-xl"
          placeholder="Search by name..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filteredMembers.map(member => (
            <Link key={member.id} href={`/people/${member.id}`}>
              <div className="flex flex-col items-center p-4 bg-card rounded-2xl shadow-sm border border-border/60 hover:shadow-md transition-shadow cursor-pointer">
                <Avatar className="w-20 h-20 mb-3 border-2 border-background shadow-sm">
                  <AvatarImage src={member.profilePhotoUrl || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary font-serif text-xl">
                    {member.firstName?.[0]}{member.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="text-center">
                  <div className="font-medium font-serif leading-tight">{member.firstName} {member.lastName}</div>
                  {member.nickname && <div className="text-xs text-muted-foreground italic mb-1">"{member.nickname}"</div>}
                  <div className="text-xs text-muted-foreground mt-1">
                    {member.birthday ? new Date(member.birthday).getFullYear() : "?"} - {member.deathDate ? new Date(member.deathDate).getFullYear() : "Present"}
                  </div>
                </div>
              </div>
            </Link>
          ))}
          
          {filteredMembers.length === 0 && (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              No family members found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
