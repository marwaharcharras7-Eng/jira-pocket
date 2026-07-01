import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider, useUser, useAuth as useClerkAuth } from "@clerk/clerk-react";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "sonner";
import { setTokenProvider } from "@/lib/api";

import { ThemeProvider } from "@/lib/theme";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";
import { AppHeader } from "@/components/AppHeader";

import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import BoardPage from "@/pages/BoardPage";
import BacklogPage from "@/pages/BacklogPage";
import ChatPage from "@/pages/ChatPage";
import DuplicatesPage from "@/pages/DuplicatesPage";
import RewriterPage from "@/pages/RewriterPage";
import PlanningPage from "@/pages/PlanningPage";
import RiskPage from "@/pages/RiskPage";
import SuggestionsPage from "@/pages/SuggestionsPage";
import TeamPage from "@/pages/TeamPage";
import NotificationDetailPage from "@/pages/NotificationDetailPage";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();
const CLERK_PK = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string;

function ClerkTokenBridge() {
  const { getToken } = useClerkAuth();
  useEffect(() => {
    setTokenProvider(() => getToken());
  }, [getToken]);
  return null;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <AppHeader />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { isSignedIn, isLoaded } = useUser();
  const { loading } = useAuth();

  if (!isLoaded || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSignedIn) return <Redirect to="/login" />;

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route path="/board" component={() => <ProtectedRoute component={BoardPage} />} />
      <Route path="/backlog" component={() => <ProtectedRoute component={BacklogPage} />} />
      <Route path="/chat" component={() => <ProtectedRoute component={ChatPage} />} />
      <Route path="/duplicates" component={() => <ProtectedRoute component={DuplicatesPage} />} />
      <Route path="/rewriter" component={() => <ProtectedRoute component={RewriterPage} />} />
      <Route path="/planning" component={() => <ProtectedRoute component={PlanningPage} />} />
      <Route path="/risk" component={() => <ProtectedRoute component={RiskPage} />} />
      <Route path="/suggestions" component={() => <ProtectedRoute component={SuggestionsPage} />} />
      <Route path="/team" component={() => <ProtectedRoute component={TeamPage} />} />
      <Route path="/notifications/:key" component={() => <ProtectedRoute component={NotificationDetailPage} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  if (!CLERK_PK) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground p-8">
        <div className="max-w-md text-center space-y-3">
          <h1 className="text-xl font-bold">Missing Clerk Configuration</h1>
          <p className="text-sm text-muted-foreground">
            Set <code className="px-1.5 py-0.5 rounded bg-muted text-foreground text-xs">VITE_CLERK_PUBLISHABLE_KEY</code> to your Clerk publishable key to enable authentication.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ClerkProvider publishableKey={CLERK_PK}>
      <ClerkTokenBridge />
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, "") ?? ""}>
              <Router />
            </WouterRouter>
            <Toaster richColors theme="dark" />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default App;
