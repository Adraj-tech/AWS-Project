import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AUTH_ON, isSignedIn, signedInEmail, signOut } from './api/auth';
import { DEMO } from './api/client';
import Login from './components/Login';
import Driver from './pages/Driver';
import Host from './pages/Host';
import './styles.css';

function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  const [signedIn, setSignedIn] = useState(isSignedIn());
  const carId = hash.startsWith('#driver/') ? hash.slice(8) : '';
  return (
    <main>
      <header className="hero">
        <h1>StationSaathi</h1>
        <p>Every wedding guest picked up, even when the train runs late.</p>
      </header>
      {DEMO && <p className="note">Demo mode: no backend connected, data is lost on refresh.</p>}
      {carId ? (
        <Driver carId={carId} />
      ) : AUTH_ON && !signedIn ? (
        <Login onDone={() => setSignedIn(true)} />
      ) : (
        <>
          {AUTH_ON && (
            <p className="note">
              Signed in as {signedInEmail()}{' '}
              <button className="ghost small" onClick={() => { signOut(); setSignedIn(false); }}>Sign out</button>
            </p>
          )}
          <Host />
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);