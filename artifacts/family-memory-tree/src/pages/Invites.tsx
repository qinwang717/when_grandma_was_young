import { useState } from "react";
import { useListFamilies, useListInvites, useCreateInvite, useRevokeInvite } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Clock, Trash2, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Invites() {
  const { toast } = useToast();
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: invites = [], isLoading, refetch } = useListInvites(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ['invites', activeFamilyId] }
  });

  const createInvite = useCreateInvite();
  const revokeInvite = useRevokeInvite();

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contributor");

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFamilyId || !email) return;

    try {
      await createInvite.mutateAsync({
        familyId: activeFamilyId,
        data: { email, role }
      });
      toast({ title: "Invite sent successfully" });
      setEmail("");
      refetch();
    } catch (error) {
      toast({ title: "Failed to send invite", variant: "destructive" });
    }
  };

  const handleRevoke = async (inviteId: number) => {
    if (!activeFamilyId) return;
    try {
      await revokeInvite.mutateAsync({ familyId: activeFamilyId, inviteId });
      toast({ title: "Invite revoked" });
      refetch();
    } catch (error) {
      toast({ title: "Failed to revoke", variant: "destructive" });
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2">Family Invites</h1>
        <p className="text-muted-foreground">Invite family members to join the archive.</p>
      </div>

      <div className="bg-card p-6 rounded-2xl border border-border/60 shadow-sm mb-10">
        <h2 className="text-lg font-serif font-medium mb-4">Send an Invitation</h2>
        <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <Input 
              type="email" 
              placeholder="Email address" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-background"
              required
            />
          </div>
          <div className="w-full sm:w-48">
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="bg-background"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="contributor">Contributor</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={createInvite.isPending || !email}>
            {createInvite.isPending ? "Sending..." : "Send Invite"}
          </Button>
        </form>
      </div>

      <div>
        <h2 className="text-lg font-serif font-medium mb-4">Pending Invites</h2>
        
        {isLoading ? (
           <div className="flex justify-center p-8"><div className="w-6 h-6 rounded-full border-3 border-primary border-t-transparent animate-spin"></div></div>
        ) : invites.filter(i => i.status === 'pending').length > 0 ? (
          <div className="grid gap-3">
            {invites.filter(i => i.status === 'pending').map(invite => (
              <div key={invite.id} className="flex items-center justify-between p-4 bg-card rounded-xl border border-border/60">
                <div className="flex items-center gap-4">
                  <div className="bg-primary/10 p-2 rounded-full text-primary">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-medium">{invite.email}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-3 mt-1">
                      <span className="flex items-center gap-1"><Shield className="w-3 h-3"/> {invite.role}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3"/> Sent {new Date(invite.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleRevoke(invite.id)} className="text-destructive hover:bg-destructive/10">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-muted-foreground bg-card/30 rounded-xl border border-dashed border-border">
            No pending invitations.
          </div>
        )}
      </div>
    </div>
  );
}
