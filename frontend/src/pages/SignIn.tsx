import { Eye, EyeOff, LoaderCircle, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { getDemoAccounts } from '../auth/demo';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { OrbCanvas } from '../components/orb/OrbCanvas';
import { Field } from '../components/ui/Controls';
import { Note } from '../components/ui/States';
import { sheen } from '../lib/sheen';
import '../styles/data.css';
import '../styles/public.css';

export default function SignIn() {
  const { session, expired, login } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [missing, setMissing] = useState<{ username?: string; password?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // which button is working
  const passwordInput = useRef<HTMLInputElement>(null);
  const [demoAccounts] = useState(getDemoAccounts);

  useEffect(() => {
    document.title = 'Sign in | FraudGuard';
  }, []);

  if (session) return <Navigate to={from?.startsWith('/app') ? from : '/app'} replace />;

  async function signIn(name: string, secret: string, button: string) {
    setBusy(button);
    setFailure(null);
    try {
      await login(name, secret); // the redirect above takes over
    } catch (e) {
      setFailure((e as Error).message);
      setBusy(null);
      if (button === 'form') passwordInput.current?.select();
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = { username: username.trim() ? undefined : 'Enter your username', password: password ? undefined : 'Enter your password' };
    setMissing(found);
    if (!found.username && !found.password) void signIn(username.trim(), password, 'form');
  }

  return (
    <div className="signin">
      <OrbCanvas className="signin-orb" mood={failure ? 'review' : 'calm'} pose={{ scale: 1.02, dim: 0.8 }} />
      <header className="signin-top"><Link to="/" aria-label="FraudGuard, home"><Logo /></Link></header>
      <main className="signin-panel glass sheen" {...sheen}>
        <h1>Sign in</h1>
        {expired && !failure && <Note tone="warning">Your session has ended. Sign in again to go on where you were.</Note>}
        <form onSubmit={submit} noValidate>
          <Field label="Username" error={missing.username}>
            {(p) => <input {...p} className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />}
          </Field>
          <Field label="Password" error={missing.password}>
            {(p) => (
              <span className="input-with">
                <input {...p} ref={passwordInput} className="input" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)}>{show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
              </span>
            )}
          </Field>
          {failure && <Note tone="error">{failure}</Note>}
          <button type="submit" className="btn btn-primary btn-large" disabled={busy !== null}>
            {busy === 'form' && <LoaderCircle className="spin" size={18} aria-hidden="true" />} Sign in
          </button>
        </form>

        {demoAccounts.length > 0 && (
          <section className="demo" aria-label="Demo accounts">
            <h2>Just looking around?</h2>
            {demoAccounts.map((a) => (
              <button key={a.role} type="button" className="demo-account" disabled={busy !== null} onClick={() => void signIn(a.username, a.password, a.role)}>
                {busy === a.role ? <LoaderCircle className="spin" size={20} aria-hidden="true" /> : a.role === 'ADMIN' ? <ShieldCheck size={20} strokeWidth={1.7} aria-hidden="true" /> : <UserRound size={20} strokeWidth={1.7} aria-hidden="true" />}
                <span><strong>Demo {a.label.toLowerCase()}</strong><span className="muted">{a.blurb}</span></span>
              </button>
            ))}
          </section>
        )}
        <p className="field-hint">Accounts and passwords are managed on the server. If you cannot sign in, ask whoever runs this FraudGuard.</p>
      </main>
    </div>
  );
}
