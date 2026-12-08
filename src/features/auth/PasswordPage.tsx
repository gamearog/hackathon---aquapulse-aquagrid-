import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LockKeyhole, Moon, Sun } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { getSupabase, hostedAuthConfigured } from '@/services/auth/supabaseAuth';
import './account.css';

export function PasswordPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme, signOut } = useApp();
  const reset = pathname === '/reset-password';
  const [checking, setChecking] = useState(reset);
  const [canReset, setCanReset] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!reset || !hostedAuthConfigured) return;
    let active = true;
    void getSupabase().then(client => client.auth.getSession()).then(({ data, error: sessionError }) => {
      if (!active) return;
      setCanReset(Boolean(data.session) && !sessionError);
      setChecking(false);
    }).catch(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [reset]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setError('');
    setSending(true);
    try {
      const client = await getSupabase();
      if (reset) {
        const password = String(values.get('password') ?? '');
        if (password !== values.get('confirm')) {
          setError('Enter the same new password in both fields.');
          return;
        }
        const { error: updateError } = await client.auth.updateUser({ password });
        if (updateError) throw updateError;
        await signOut();
        navigate('/sign-in?password_updated=1', { replace: true });
      } else {
        const email = String(values.get('email') ?? '').trim();
        const { error: resetError } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('/reset-password', window.location.origin).href,
        });
        if (resetError) throw resetError;
        setSent(true);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not complete the request. Try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="account-screen">
      <header className="account-top">
        <Link to="/sign-in"><ArrowLeft size={16} aria-hidden="true" /> Sign in</Link>
        <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
          {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
        </button>
      </header>
      <div className="account-card">
        <div className="account-mark"><LockKeyhole size={24} aria-hidden="true" /></div>
        <h1>{reset ? 'Set a new password' : sent ? 'Check your inbox' : 'Reset your password'}</h1>
        {!hostedAuthConfigured ? <p role="status">Account recovery is currently unavailable.</p> :
          reset && checking ? <p role="status">Checking your recovery link…</p> :
          reset && !canReset ? (
            <>
              <p>Open a valid recovery link in the browser where you requested it.</p>
              <Link to="/forgot-password" className="account-submit">Request a new link <ArrowRight size={16} aria-hidden="true" /></Link>
            </>
          ) : sent ? <p role="status">If that address has an account, Supabase will send a recovery link. Open it in this browser.</p> : (
            <>
              <p>{reset ? 'Choose a password with at least eight characters.' : 'Enter your account email to request a recovery link.'}</p>
              <form onSubmit={submit} className="account-form">
                {reset ? <>
                  <label>New password<input type="password" name="password" autoComplete="new-password" minLength={8} maxLength={256} required /></label>
                  <label>Repeat new password<input type="password" name="confirm" autoComplete="new-password" minLength={8} maxLength={256} required /></label>
                </> : <label>Email ID<input type="email" name="email" autoComplete="email" required /></label>}
                <button className="account-submit" type="submit" disabled={sending}>
                  {sending ? 'Please wait…' : reset ? 'Update password' : 'Send recovery link'} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        {error && <p className="account-error" role="alert">{error}</p>}
      </div>
    </main>
  );
}

