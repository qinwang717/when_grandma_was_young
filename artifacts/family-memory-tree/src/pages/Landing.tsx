// Landing.tsx — Not used in offline mode (routing goes directly to /tree or /setup)
// Kept as a placeholder; no Clerk dependencies

import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-md text-center space-y-6 relative z-10">
        <h1 className="text-4xl font-serif font-bold text-foreground">外婆年轻时</h1>
        <p className="text-muted-foreground text-lg">
          一个私密、亲近的家庭档案，用来保存家人的故事、照片和记忆。
        </p>
        <Link href="/setup">
          <Button size="lg" className="rounded-xl px-8">
            开始记录
          </Button>
        </Link>
      </div>
    </div>
  );
}
