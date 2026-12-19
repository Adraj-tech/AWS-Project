import { useState } from 'react';
import { confirmSignUp, signIn, signUp } from '../api/auth';

type Mode = 'in' | 'up' | 'confirm';

export default function Login({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'in') {
        await signIn(email.trim(), password);
        onDone();
      } else if (mode === 'up') {
        await signUp(email.trim(), password);
        setMode('confirm');
      } else {
        await confirmSignUp(email.trim(), code);
        await signIn(email.trim(), password);
        onDone();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card login" onSubmit={submit}>
      <h2>{mode === 'in' ? 'Host sign in' : mode === 'up' ? 'Create host account' : 'Confirm your email'}</h2>
      <p className="meta">
        Only the host needs an account. Drivers just open the link the host shares, with no login.
      </p>
      {error && <p className="error">{error}</p>}
      {mode !== 'confirm' ? (
        <>
          <label>Email
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>Password {mode === 'up' && '(8+ characters, with a capital letter and a number)'}
            <input
              required
              type="password"
              minLength={8}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </>
      ) : (
        <label>Code from the email we sent to {email}
          <input required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
      )}
      <button disabled={busy}>{busy ? 'Please wait...' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Sign up' : 'Confirm'}</button>
      {mode !== 'confirm' && (
        <button type="button" className="ghost" onClick={() => { setError(''); setMode(mode === 'in' ? 'up' : 'in'); }}>
          {mode === 'in' ? 'New host? Create an account' : 'Have an account? Sign in'}
        </button>
      )}
    </form>
  );
}