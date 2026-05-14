// Settings.tsx — Local archive settings (cloud roles/invites removed)

import { useListFamilies, useGetFamilyStats } from "@/lib/local-hooks";
import { Settings as SettingsIcon, HardDrive, Database } from "lucide-react";

export default function Settings() {
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: stats } = useGetFamilyStats(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ["familyStats", activeFamilyId] },
  });

  const family = families?.[0];

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2 flex items-center gap-3">
          <SettingsIcon className="w-8 h-8 text-primary" /> Family Settings
        </h1>
        <p className="text-muted-foreground">Manage your local family archive.</p>
      </div>

      <div className="grid gap-6">
        {/* Archive info */}
        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/60">
          <h2 className="text-xl font-serif font-semibold mb-4 flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-primary" /> Archive
          </h2>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Name</p>
              <p className="font-medium">{family?.name ?? "—"}</p>
            </div>
            {family?.description && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  Description
                </p>
                <p className="text-sm text-muted-foreground">{family.description}</p>
              </div>
            )}
            {family?.createdAt && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  Created
                </p>
                <p className="text-sm text-muted-foreground">
                  {new Date(family.createdAt).toLocaleDateString()}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/60">
          <h2 className="text-xl font-serif font-semibold mb-4 flex items-center gap-2">
            <Database className="w-5 h-5 text-primary" /> Archive Stats
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Members", value: stats?.memberCount ?? "—" },
              { label: "Memories", value: stats?.memoryCount ?? "—" },
              { label: "Connections", value: stats?.relationshipCount ?? "—" },
            ].map(({ label, value }) => (
              <div key={label} className="text-center p-4 bg-muted/50 rounded-xl">
                <div className="text-3xl font-bold font-serif text-foreground mb-1">{value}</div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Privacy notice */}
        <div className="bg-primary/5 rounded-2xl p-6 border border-primary/20">
          <h2 className="text-base font-semibold mb-2 text-foreground">Private Local Archive</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            All family data is stored privately on this device using IndexedDB. No account or
            internet connection is required.
            {/* TODO: Encrypted cloud sync — planned for a future release */}
          </p>
        </div>
      </div>
    </div>
  );
}
