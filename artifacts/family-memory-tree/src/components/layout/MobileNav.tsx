import { Users, GitFork, Search as SearchIcon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useTreeNav } from "@/lib/tree-nav-context";

const LEFT_RIGHT_ITEMS = [
  { href: "/people", icon: Users, label: "People" },
  { href: "/search", icon: SearchIcon, label: "Search" },
];

export function MobileNav() {
  const [location] = useLocation();
  const isTreeActive = location.startsWith("/tree");
  const { drifted, refocus } = useTreeNav();

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t border-border/30 bg-card/85 backdrop-blur-md pb-safe z-50 md:hidden">
      <div className="flex justify-around items-center h-16 px-2">

        {/* People */}
        <Link href="/people">
          <div className={cn(
            "flex flex-col items-center justify-center gap-1 cursor-pointer px-6",
            location.startsWith("/people") ? "text-primary" : "text-muted-foreground hover:text-foreground"
          )}>
            <Users className={cn("h-5 w-5", location.startsWith("/people") && "fill-primary/20")}
              strokeWidth={location.startsWith("/people") ? 2.5 : 2} />
            <span className="text-[10px] font-medium">People</span>
          </div>
        </Link>

        {/* Tree — elevated center circle */}
        {isTreeActive && drifted ? (
          <button
            onClick={refocus}
            className="flex flex-col items-center justify-center gap-1.5 cursor-pointer -mt-5 bg-transparent border-none p-0"
          >
            <div className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 bg-emerald-500 text-white shadow-emerald-300/40">
              <GitFork className="h-6 w-6" strokeWidth={2.5} />
            </div>
            <span className="text-[10px] font-semibold tracking-wide text-emerald-600">Tree</span>
          </button>
        ) : (
          <Link href="/tree">
            <div className="flex flex-col items-center justify-center gap-1.5 cursor-pointer -mt-5">
              <div className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-200",
                isTreeActive
                  ? "bg-primary text-primary-foreground shadow-primary/30"
                  : "bg-card border-2 border-border/60 text-muted-foreground hover:border-primary/40 hover:text-primary"
              )}>
                <GitFork className="h-6 w-6" strokeWidth={isTreeActive ? 2.5 : 2} />
              </div>
              <span className={cn(
                "text-[10px] font-semibold tracking-wide",
                isTreeActive ? "text-primary" : "text-muted-foreground"
              )}>Tree</span>
            </div>
          </Link>
        )}

        {/* Search */}
        <Link href="/search">
          <div className={cn(
            "flex flex-col items-center justify-center gap-1 cursor-pointer px-6",
            location.startsWith("/search") ? "text-primary" : "text-muted-foreground hover:text-foreground"
          )}>
            <SearchIcon className={cn("h-5 w-5", location.startsWith("/search") && "fill-primary/20")}
              strokeWidth={location.startsWith("/search") ? 2.5 : 2} />
            <span className="text-[10px] font-medium">Search</span>
          </div>
        </Link>

      </div>
    </nav>
  );
}
