import { useEffect, useState } from 'react';
import { checkHealth } from '../api/client';

export default function Host() {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => { checkHealth().then(setOnline); }, []);
  // TODO: guests, cars, plan, alerts
  return (
    <main>
      <h1>Lene Kaun Jayega?</h1>
      <p>API: {online === null ? 'checking' : online ? 'connected' : 'not connected'}</p>
    </main>
  );
}
