import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { useNavigate } from "react-router-dom";

type AppRole = Database["public"]["Enums"]["app_role"];

interface AuthContextType {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  profile: { full_name: string; location: string | null; phone: string | null } | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  profile: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {

  const navigate = useNavigate();

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<AuthContextType["profile"]>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = async (userId: string) => {
    try {

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle();

      const { data: profileData } = await supabase
        .from("profiles")
        .select("full_name, location, phone")
        .eq("user_id", userId)
        .maybeSingle();

      setRole(roleData?.role ?? null);
      setProfile(profileData ?? null);

    } catch (err) {
      console.error("Error fetching user data:", err);
      setRole(null);
      setProfile(null);
    }
  };

  useEffect(() => {

    const loadSession = async () => {

      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("Session error:", error);
        setLoading(false);
        return;
      }

      const currentSession = data.session;

      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        await fetchUserData(currentSession.user.id);
      }

      setLoading(false);
    };

    loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          setTimeout(() => fetchUserData(session.user.id), 0);
        } else {
          setRole(null);
          setProfile(null);
          //setApprovalStatus(null);
        }

      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };

  }, []);

//   useEffect(() => {
//   const {
//     data: { subscription },
//   } = supabase.auth.onAuthStateChange((_event, session) => {
//     setSession(session);
//     setUser(session?.user ?? null);
//   });

//   return () => subscription.unsubscribe();
// }, []);

  const signOut = async () => {

    await supabase.auth.signOut();

    setSession(null);
    setUser(null);
    setRole(null);
    setProfile(null);

    window.location.href = "/auth";
  };

//  const signOut = async () => {
//   await supabase.auth.signOut();
//   navigate("/");
// };

  return (
    <AuthContext.Provider value={{ session, user, role, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};