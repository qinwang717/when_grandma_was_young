import { Link } from "wouter";
import { SignInButton, SignUpButton, useUser } from "@clerk/react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  const { isSignedIn } = useUser();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Decorative background */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-secondary/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-2xl w-full text-center space-y-8 relative z-10">
        <div className="mx-auto w-24 h-24 mb-8 bg-card rounded-2xl shadow-xl flex items-center justify-center border border-border/50">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Logo" className="w-16 h-16" />
        </div>

        <h1 className="text-4xl md:text-6xl font-serif text-foreground leading-tight">
          Preserve your family's <br />
          <span className="text-primary italic">most precious</span> memories.
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
          A private, intimate archive where generations can share stories, photos, and history. Like a memory box on a rainy Sunday.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
          {!isSignedIn ? (
            <>
              <SignUpButton mode="modal">
                <Button size="lg" className="w-full sm:w-auto text-lg px-8 py-6 rounded-xl font-medium shadow-md">
                  Start Your Archive
                </Button>
              </SignUpButton>
              <SignInButton mode="modal">
                <Button variant="outline" size="lg" className="w-full sm:w-auto text-lg px-8 py-6 rounded-xl font-medium border-primary/20 hover:bg-primary/5">
                  Sign In
                </Button>
              </SignInButton>
            </>
          ) : (
            <Link href="/tree">
              <Button size="lg" className="w-full sm:w-auto text-lg px-8 py-6 rounded-xl font-medium shadow-md">
                Open Your Archive
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
