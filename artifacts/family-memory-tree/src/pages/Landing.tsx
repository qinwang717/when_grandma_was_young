// Landing.tsx — Not used in offline mode (routing goes directly to /tree or /setup)
// Kept as a placeholder; no Clerk dependencies

import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-md text-center space-y-6 relative z-10">
        <h1 className="text-4xl font-serif font-bold text-foreground">Family Memory Tree</h1>
        <p className="text-muted-foreground text-lg">
          A private, intimate archive for your family's stories, photos, and memories.
        </p>
        <Link href="/setup">
          <Button size="lg" className="rounded-xl px-8">
            Get Started
          </Button>
        </Link>
      </div>
    </div>
  );
}
