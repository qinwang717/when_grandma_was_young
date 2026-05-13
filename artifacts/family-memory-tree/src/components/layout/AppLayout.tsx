import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
import { useLocation } from "wouter";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isAuthPage = location.startsWith("/sign-in") || location.startsWith("/sign-up") || location === "/";

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-[100dvh] bg-background">
      <Sidebar />
      <main className="flex-1 w-full pb-16 md:pb-0 relative overflow-x-hidden">
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
