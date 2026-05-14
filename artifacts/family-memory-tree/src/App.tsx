// App.tsx — Offline-first routing, no Clerk auth required
// Cloud auth removed: all data lives in IndexedDB via local-hooks.ts

import { useEffect } from "react";
import { Switch, Route, useLocation, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/AppLayout";
import Tree from "@/pages/Tree";
import People from "@/pages/People";
import Memories from "@/pages/Memories";
import Search from "@/pages/Search";
import MemberProfile from "@/pages/MemberProfile";
import MemoryNew from "@/pages/MemoryNew";
import MemoryDetail from "@/pages/MemoryDetail";
import Invites from "@/pages/Invites";
import Settings from "@/pages/Settings";
import Setup from "@/pages/Setup";
import Suggestions from "@/pages/Suggestions";
import { useListFamilies } from "@/lib/local-hooks";

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

// Redirect "/" → /tree when a family exists, /setup on first launch
function HomeRedirect() {
  const { data: families, isLoading } = useListFamilies();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (families && families.length > 0) {
      setLocation("/tree", { replace: true });
    } else {
      setLocation("/setup", { replace: true });
    }
  }, [families, isLoading, setLocation]);

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
    </div>
  );
}

function AppRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppLayout>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/setup" component={Setup} />
            <Route path="/tree" component={Tree} />
            <Route path="/people" component={People} />
            <Route path="/memories/new" component={MemoryNew} />
            <Route path="/memories/:memoryId" component={MemoryDetail} />
            <Route path="/memories" component={Memories} />
            <Route path="/search" component={Search} />
            <Route path="/suggestions" component={Suggestions} />
            <Route path="/people/:memberId" component={MemberProfile} />
            <Route path="/invites" component={Invites} />
            <Route path="/settings" component={Settings} />
            <Route component={NotFound} />
          </Switch>
        </AppLayout>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <AppRoutes />
    </WouterRouter>
  );
}

export default App;
