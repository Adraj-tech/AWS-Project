import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DEMO } from './api/client';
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
  const carId = hash.startsWith('#driver/') ? hash.slice(8) : '';
  return (
    <main>
      <header className="hero">
        <h1>StationSaathi</h1>
        <p>Every wedding guest picked up, even when the train runs late.</p>
      </header>
      {DEMO && <p className="note">Demo mode: no backend connected, data is lost on refresh.</p>}
      {carId ? <Driver carId={carId} /> : <Host />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);