import { useState } from "react";
import { useSearchFamily, useListFamilies } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Search as SearchIcon, Users, BookOpen } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Search() {
  const [q, setQ] = useState("");
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const searchMutation = useSearchFamily();

  // Simple debounce-like effect could go here, but for now we'll search on enter or button click
  // Or just rely on local filtering if we fetched everything, but we have a search endpoint.

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFamilyId || !q.trim()) return;
    
    searchMutation.mutate({
      familyId: activeFamilyId,
      data: { q }
    });
  };

  const results = searchMutation.data;

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2">Search Archive</h1>
        <p className="text-muted-foreground">Find people, stories, and facts.</p>
      </div>

      <form onSubmit={handleSearch} className="relative mb-10">
        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input 
          className="pl-12 py-6 bg-card border-border/60 shadow-sm rounded-xl text-lg"
          placeholder="Search..." 
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button type="submit" className="hidden" />
      </form>

      {searchMutation.isPending ? (
        <div className="flex justify-center p-12">
          <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
        </div>
      ) : results ? (
        <div className="space-y-8">
          {results.members?.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-medium mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> People
              </h2>
              <div className="grid gap-3">
                {results.members.map(member => (
                  <Link key={member.id} href={`/people/${member.id}`}>
                    <div className="flex items-center gap-4 bg-card p-3 rounded-xl border border-border/50 hover:bg-muted/30 cursor-pointer">
                      <Avatar>
                        <AvatarImage src={member.profilePhotoUrl || undefined} />
                        <AvatarFallback>{member.firstName?.[0]}</AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">{member.firstName} {member.lastName}</div>
                        <div className="text-xs text-muted-foreground">{member.hometown || 'Unknown location'}</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.memories?.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-medium mb-4 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" /> Memories
              </h2>
              <div className="grid gap-3">
                {results.memories.map(memory => (
                  <Link key={memory.id} href={`/memories/${memory.id}`}>
                    <div className="bg-card p-4 rounded-xl border border-border/50 hover:bg-muted/30 cursor-pointer">
                      <div className="font-medium text-lg font-serif mb-1">{memory.title}</div>
                      <div className="text-sm text-muted-foreground line-clamp-2">{memory.content}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.members?.length === 0 && results.memories?.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              No results found for "{q}"
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground/60 flex flex-col items-center">
          <SearchIcon className="w-12 h-12 mb-4 opacity-20" />
          <p>Search your family's history</p>
        </div>
      )}
    </div>
  );
}
