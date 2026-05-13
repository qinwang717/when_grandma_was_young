import { Home, Users, BookOpen, Search as SearchIcon, Image as ImageIcon, Settings, UserPlus } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { UserButton, useUser } from "@clerk/react";

const MAIN_NAV = [
  { href: "/tree", icon: Home, label: "Family Tree" },
  { href: "/people", icon: Users, label: "People" },
  { href: "/memories", icon: BookOpen, label: "Memories" },
  { href: "/suggestions", icon: ImageIcon, label: "Photo Suggestions" },
  { href: "/search", icon: SearchIcon, label: "Search" },
];

const SECONDARY_NAV = [
  { href: "/invites", icon: UserPlus, label: "Invites" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function Sidebar() {
  const [location] = useLocation();
  const { user } = useUser();

  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-border bg-card/50 h-screen sticky top-0">
      <div className="p-6 flex items-center space-x-3">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Logo" className="w-8 h-8" />
        <span className="font-serif text-xl font-bold text-foreground">Memory Tree</span>
      </div>

      <div className="flex-1 px-4 py-4 space-y-8 overflow-y-auto">
        <nav className="space-y-1">
          {MAIN_NAV.map((item) => {
            const isActive = location.startsWith(item.href);
            const Icon = item.icon;
            
            return (
              <Link key={item.href} href={item.href}>
                <div className={cn(
                  "flex items-center space-x-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors",
                  isActive 
                    ? "bg-primary/10 text-primary font-medium" 
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}>
                  <Icon className={cn("h-5 w-5", isActive && "fill-primary/20")} strokeWidth={isActive ? 2.5 : 2} />
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        <div>
          <h4 className="px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Family</h4>
          <nav className="space-y-1">
            {SECONDARY_NAV.map((item) => {
              const isActive = location.startsWith(item.href);
              const Icon = item.icon;
              
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center space-x-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors",
                    isActive 
                      ? "bg-primary/10 text-primary font-medium" 
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}>
                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} />
                    <span>{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t border-border mt-auto">
        <div className="flex items-center space-x-3 px-3 py-2">
          <UserButton appearance={{ elements: { userButtonAvatarBox: "w-8 h-8" } }} />
          <div className="flex flex-col">
            <span className="text-sm font-medium leading-none">{user?.fullName || "User"}</span>
            <span className="text-xs text-muted-foreground mt-1 truncate max-w-[140px]">{user?.primaryEmailAddress?.emailAddress}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
