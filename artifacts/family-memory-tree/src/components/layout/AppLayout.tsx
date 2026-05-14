import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
import { useLocation } from "wouter";
import { TreeNavProvider } from "@/lib/tree-nav-context";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  // Setup is a full-screen standalone flow; hide nav chrome
  const isStandalonePage = location === "/setup";

  if (isStandalonePage) {
    return <>{children}</>;
  }

  return (
    <TreeNavProvider>
      <div className="flex min-h-[100dvh] bg-background">
        <Sidebar />
        <main className="flex-1 w-full pb-16 md:pb-0 relative overflow-x-hidden">
          {children}
        </main>
        <MobileNav />
      </div>
    </TreeNavProvider>
  );
}
