import { useListFamilies, useGetFamilyStats, useListFamilyUserRoles, useUpdateFamilyUserRole } from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, Users, HardDrive } from "lucide-react";

export default function Settings() {
  const { user } = useUser();
  const { toast } = useToast();
  
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: stats } = useGetFamilyStats(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['familyStats', activeFamilyId] }
  });

  const { data: roles = [], refetch } = useListFamilyUserRoles(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['familyRoles', activeFamilyId] }
  });

  const updateRole = useUpdateFamilyUserRole();

  const handleRoleChange = async (userId: number, newRole: string) => {
    if (!activeFamilyId) return;
    try {
      await updateRole.mutateAsync({
        familyId: activeFamilyId,
        userId: userId,
        data: { role: newRole }
      });
      toast({ title: "Role updated" });
      refetch();
    } catch (e) {
      toast({ title: "Failed to update role", variant: "destructive" });
    }
  };

  const myRole = families?.[0]?.myRole;
  const isAdmin = myRole === 'owner' || myRole === 'admin';

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2 flex items-center gap-3">
          <SettingsIcon className="w-8 h-8 text-primary" /> Family Settings
        </h1>
        <p className="text-muted-foreground">Manage your family archive configuration and access.</p>
      </div>

      {activeFamilyId && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          <div className="bg-card p-4 rounded-xl border border-border/60 text-center">
            <div className="text-3xl font-serif font-bold text-primary mb-1">{stats.memberCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Family Members</div>
          </div>
          <div className="bg-card p-4 rounded-xl border border-border/60 text-center">
            <div className="text-3xl font-serif font-bold text-primary mb-1">{stats.memoryCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Memories</div>
          </div>
          <div className="bg-card p-4 rounded-xl border border-border/60 text-center">
            <div className="text-3xl font-serif font-bold text-primary mb-1">{stats.generationDepth}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Generations</div>
          </div>
          <div className="bg-card p-4 rounded-xl border border-border/60 text-center">
            <div className="text-3xl font-serif font-bold text-primary mb-1">{stats.contributorCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Active Users</div>
          </div>
        </div>
      )}

      <div className="bg-card rounded-2xl border border-border/60 overflow-hidden mb-8">
        <div className="p-6 border-b border-border/50 bg-muted/30">
          <h2 className="text-xl font-serif font-medium flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" /> Access Management
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Control who can view and edit the family archive.</p>
        </div>
        
        <div className="divide-y divide-border/50">
          {roles.map(r => (
            <div key={r.userId} className="p-4 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar>
                  <AvatarImage src={r.userAvatarUrl || undefined} />
                  <AvatarFallback>{r.userName?.[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium flex items-center gap-2">
                    {r.userName} 
                    {r.userEmail === user?.primaryEmailAddress?.emailAddress && <Badge variant="secondary" className="text-[10px]">You</Badge>}
                  </div>
                  <div className="text-sm text-muted-foreground">{r.userEmail}</div>
                </div>
              </div>
              
              <div className="w-full sm:w-40">
                <Select 
                  value={r.role} 
                  onValueChange={(val) => handleRoleChange(r.userId, val)}
                  disabled={!isAdmin || r.role === 'owner' || r.userEmail === user?.primaryEmailAddress?.emailAddress}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {r.role === 'owner' && <SelectItem value="owner">Owner</SelectItem>}
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="contributor">Contributor</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="bg-card rounded-2xl border border-border/60 p-6 flex items-start gap-4">
        <div className="bg-primary/10 p-3 rounded-full text-primary mt-1">
          <HardDrive className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-serif font-medium mb-1">Data Export</h3>
          <p className="text-sm text-muted-foreground mb-4">Download a complete ZIP archive of all photos, stories, and family tree data. This ensures your history is never locked into one platform.</p>
          <Button variant="outline" className="font-medium border-primary/30 text-primary hover:bg-primary/5">Request Archive Export</Button>
        </div>
      </div>

    </div>
  );
}
