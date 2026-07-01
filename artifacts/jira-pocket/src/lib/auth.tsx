import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useUser, useClerk } from "@clerk/clerk-react";
import { api } from "@/lib/api";

export type AppRole = "manager" | "technician";

export type Profile = {
  id: string;
  email: string;
  displayName: string | null;
  jiraEmail: string | null;
  jiraAccountId: string | null;
  avatarUrl: string | null;
  role: AppRole | null;
};

type AuthContextValue = {
  loading: boolean;
  profile: Profile | null;
  role: AppRole | null;
  isManager: boolean;
  isTechnician: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut: clerkSignOut } = useClerk();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile() {
    try {
      const hint = user ? {
        email: user.primaryEmailAddress?.emailAddress,
        displayName: user.fullName ?? user.username ?? undefined,
        avatarUrl: user.imageUrl ?? undefined,
      } : undefined;
      const p = await api.getProfile(hint);
      setProfile(p);
    } catch {
      setProfile(null);
    }
  }

  async function refresh() { await loadProfile(); }

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { setProfile(null); setLoading(false); return; }
    loadProfile().finally(() => setLoading(false));
  }, [isLoaded, isSignedIn, user?.id]);

  async function signOut() {
    await clerkSignOut();
    setProfile(null);
  }

  const role = profile?.role ?? null;

  return (
    <AuthContext.Provider value={{ loading: !isLoaded || loading, profile, role, isManager: role === "manager", isTechnician: role === "technician", signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
