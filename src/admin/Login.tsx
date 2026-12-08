import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { LogoMark } from '../components/Brand';
import { Icon } from '../components/Icon';
import { Spinner } from '../components/ui';
import { setTitle } from '../lib/format';
import { supabase } from '../lib/supabase';
import { useAdminAuth } from './auth';

function loginError(message: string) {
  if (/invalid login credentials/i.test(message)) return 'الإيميل أو كلمة السر غلط.';
  if (/email not confirmed/i.test(message)) return 'الإيميل ده لسه متأكدش. راجع رسالة التأكيد في بريدك.';
  if (/rate limit|too many/i.test(message)) return 'محاولات كتير ورا بعض. استنى شوية وجرّب تاني.';
  if (/fetch|network/i.test(message)) return 'مفيش اتصال بالإنترنت.';
  return 'معرفناش نسجل الدخول. جرّب تاني.';
}

export function Login() {
  const auth = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/admin';
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => setTitle('دخول لوحة الإدارة'), []);

  if (auth.status === 'loading') return <Spinner />;
  if (auth.status === 'signed-in' && auth.isAdmin) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError('اكتب الإيميل.');
    setBusy(true);
    if (mode === 'login') {
      if (!password) {
        setBusy(false);
        return setError('اكتب كلمة السر.');
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setError(loginError(error.message));
      navigate(from, { replace: true });
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}admin/reset-password`,
      });
      setBusy(false);
      if (error) return setError(loginError(error.message));
      setSent(true);
    }
  };

  return (
    <div className="admin-auth">
      <form className="admin-auth-card" onSubmit={submit} noValidate>
        <div className="admin-auth-logo">
          <LogoMark size={84} />
        </div>
        <h1>{mode === 'login' ? 'دخول لوحة الإدارة' : 'استرجاع كلمة السر'}</h1>

        {sent ? (
          <p className="note">لو الإيميل ده مسجّل، هيوصلك لينك لتغيير كلمة السر. افتحه من نفس الجهاز.</p>
        ) : (
          <>
            <div className="field">
              <label htmlFor="email">الإيميل</label>
              <input
                id="email"
                type="email"
                dir="ltr"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={error && !email ? true : undefined}
              />
            </div>
            {mode === 'login' && (
              <div className="field">
                <label htmlFor="password">كلمة السر</label>
                <div className="password-field">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'اخفي كلمة السر' : 'اظهر كلمة السر'}
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p className="form-alert" role="alert">
                <Icon name="alert" size={18} /> {error}
              </p>
            )}
            <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={busy}>
              {busy && <span className="spinner sm" aria-hidden="true" />}
              {mode === 'login' ? 'دخول' : 'ابعت لينك التغيير'}
            </button>
          </>
        )}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setMode(mode === 'login' ? 'forgot' : 'login');
            setError(null);
            setSent(false);
          }}
        >
          {mode === 'login' ? 'نسيت كلمة السر؟' : 'رجوع لتسجيل الدخول'}
        </button>
      </form>
    </div>
  );
}

export function ResetPassword() {
  const auth = useAdminAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setTitle('كلمة سر جديدة'), []);

  if (auth.status === 'loading') return <Spinner />;
  if (auth.status === 'signed-out') {
    return (
      <div className="admin-auth">
        <div className="admin-auth-card">
          <h1>اللينك ده انتهى</h1>
          <p className="note">اطلب لينك جديد من صفحة الدخول.</p>
          <a className="btn btn-dark btn-block" href={`${import.meta.env.BASE_URL}admin/login`}>
            صفحة الدخول
          </a>
        </div>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('كلمة السر لازم تكون 8 حروف أو أرقام على الأقل.');
    if (password !== confirm) return setError('كلمتين السر مش زي بعض.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(/same/i.test(error.message) ? 'اختار كلمة سر مختلفة عن القديمة.' : 'معرفناش نغيّر كلمة السر. جرّب تاني.');
    navigate('/admin', { replace: true });
  };

  return (
    <div className="admin-auth">
      <form className="admin-auth-card" onSubmit={submit} noValidate>
        <h1>كلمة سر جديدة</h1>
        <div className="field">
          <label htmlFor="np">كلمة السر الجديدة</label>
          <input id="np" type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="npc">اكتبها تاني</label>
          <input id="npc" type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && (
          <p className="form-alert" role="alert">
            <Icon name="alert" size={18} /> {error}
          </p>
        )}
        <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={busy}>
          {busy && <span className="spinner sm" aria-hidden="true" />}
          حفظ كلمة السر
        </button>
      </form>
    </div>
  );
}
