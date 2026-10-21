import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Spinner } from '../components/ui';
import { supabase } from '../lib/supabase';

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; session: Session; isAdmin: boolean; recovery: boolean };

const AuthContext = createContext<AuthState>({ status: 'loading' });

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    // Set by the password-reset link; cleared once the new password is saved.
    let recovery = false;
    const check = async (session: Session | null) => {
      if (!session) {
        if (alive) setState({ status: 'signed-out' });
        return;
      }
      const { data, error } = await supabase.rpc('is_admin');
      if (alive) setState({ status: 'signed-in', session, isAdmin: !error && data === true, recovery });
    };

    supabase.auth.getSession().then(({ data }) => check(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recovery = true;
      if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') recovery = false;
      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') return;
      // Supabase calls must not run inside this callback; defer them.
      setTimeout(() => check(session), 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAdminAuth = () => useContext(AuthContext);

export function RequireAdmin({ children }: { children: ReactNode }) {
  const auth = useAdminAuth();
  const location = useLocation();

  if (auth.status === 'loading') return <Spinner />;
  if (auth.status === 'signed-out') return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (auth.recovery) return <Navigate to="/admin/reset-password" replace />;
  if (!auth.isAdmin) {
    return (
      <div className="admin-auth">
        <div className="admin-auth-card">
          <h1>الحساب ده مش مسجّل كمدير</h1>
          <p className="note">
            اتسجل دخول بـ <span dir="ltr">{auth.session.user.email}</span>، بس الحساب ده مالوش صلاحية على لوحة الإدارة.
          </p>
          <button type="button" className="btn btn-dark btn-block" onClick={() => supabase.auth.signOut()}>
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
