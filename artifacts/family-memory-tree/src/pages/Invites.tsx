// Invites.tsx — Offline stub: sharing/invitations not available in local mode

import { Users } from "lucide-react";

export default function Invites() {
  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen pb-24 flex flex-col items-center justify-center">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-6">
          <Users className="w-8 h-8 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-serif font-bold text-foreground mb-3">
          Sharing not available
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          This archive lives privately on your device. Multi-device sharing and family invitations
          are planned for a future update.
        </p>
      </div>
    </div>
  );
}
