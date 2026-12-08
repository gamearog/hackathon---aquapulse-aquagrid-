import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Droplets, Moon, Sun } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { getSupabase, hostedAuthConfigured } from '@/services/auth/supabaseAuth';
import './account.css';

export function AccountPage() {
  const { user, theme, toggleTheme, signOut } = useApp();
  const { pathname } = useLocation();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(false);
  const registering = pathname === '/sign-up';
  const next = search.get('return') === 'community' ? '/community/new' : '/citizen/copilot';
  const returnQuery = next === '/community/new' ? '?return=community' : '';
  const account = user && !user.isDemoAccount ? user : null;

  useEffect(() => {
    setError('');
    setConfirmation(false);
  }, [pathname]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    const displayName = String(fields.get('name') ?? '').trim();
    if (registering && !displayName) {
      setError('Enter a display name.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const client = await getSupabase();
      if (registering) {
        const redirect = new URL('/sign-in' + returnQuery, window.location.origin);
        const { data, error: signupError } = await client.auth.signUp({
          email, password, options: { emailRedirectTo: redirect.toString(), data: { display_name: displayName } },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setConfirmation(true);
          return;
        }
      } else {
        const { error: loginError } = await client.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
      }
      navigate(next, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-screen">
      <header className="account-top">
        <Link to="/"><ArrowLeft size={16} aria-hidden="true" /> AquaPulse</Link>
        <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
          {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
        </button>
      </header>
      <div className="account-card">
        <div className="account-mark"><Droplets size={24} aria-hidden="true" /></div>
        <h1>{account ? 'Your account' : confirmation ? 'Check your inbox' : registering ? 'Create your account' : 'Sign in to AquaPulse'}</h1>
        {account ? (
          <>
            <p>Signed in as {account.alias}. Use your account to post observations and track reports on this device.</p>
            <dl className="account-identity"><dt>Account ID</dt><dd>{account.id}</dd></dl>
            <Link className="account-submit" to={next}>Continue <ArrowRight size={16} aria-hidden="true" /></Link>
            <button type="button" className="account-text-button" onClick={() => void handleSignOut()} disabled={busy}>Sign out</button>
          </>
        ) : confirmation ? (
          <>
            <p role="status">If this email can be registered, a confirmation link will arrive shortly. Confirm your address, then sign in.</p>
            <Link className="account-submit" to={'/sign-in' + returnQuery}>Back to sign in <ArrowRight size={16} aria-hidden="true" /></Link>
          </>
        ) : (
          <>
            {search.get('password_updated') === '1' && <p role="status">Password updated. Sign in with your new password.</p>}
            <p>{registering ? 'Join your neighbourhood’s water conversation.' : 'Use your email ID and password to continue.'}</p>
            <form key={pathname} onSubmit={handleSubmit} className="account-form">
              {registering && <label>Display name<input name="name" autoComplete="nickname" required maxLength={48} /></label>}
              <label>Email ID<input name="email" type="email" autoComplete="username" required /></label>
              <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 8 : undefined} maxLength={256} /></label>
              <button type="submit" className="account-submit" disabled={busy || !hostedAuthConfigured}>
                {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              {!hostedAuthConfigured && <p role="status">Account sign-in is currently unavailable.</p>}
            </form>
            {!registering && <Link className="account-demo" to="/forgot-password">Forgot password?</Link>}
            <p className="account-switch">
              <Link to={(registering ? '/sign-in' : '/sign-up') + returnQuery}>{registering ? 'Already have an account? Sign in' : 'Create an account'}</Link>
            </p>
            <Link className="account-demo" to={next === '/community/new' ? '/demo?return=community-new' : '/demo'}>Explore with a demo account</Link>
          </>
        )}
        {error && <p className="account-error" role="alert">{error}</p>}
      </div>
    </main>
  );
}

