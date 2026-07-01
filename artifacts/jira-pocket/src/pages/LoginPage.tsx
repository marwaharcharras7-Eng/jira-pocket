import { useEffect } from "react";
import { useLocation } from "wouter";
import { SignIn } from "@clerk/clerk-react";
import { Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useUser } from "@clerk/clerk-react";

export default function LoginPage() {
  const { isSignedIn, isLoaded } = useUser();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (isLoaded && isSignedIn) navigate("/");
  }, [isLoaded, isSignedIn, navigate]);

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 bg-background">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div
        className="absolute inset-0 -z-10 opacity-50"
        style={{ background: "radial-gradient(ellipse 60% 50% at 50% 0%, oklch(0.68 0.20 255 / 0.25), transparent 70%)" }}
      />
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-12 rounded-xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground font-bold text-xl shadow-[0_0_30px_oklch(0.68_0.20_255_/_0.5)]">
            A
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Jira in Your Pocket</h1>
          <p className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1.5">
            <Sparkles className="size-3.5 text-primary" />
            CMV Maintenance Backlog Intelligence
          </p>
        </div>
        <SignIn routing="hash" />
      </div>
    </div>
  );
}
