import { useCallback, useEffect, useState } from 'react';
import { getState, type State } from './client';

export function useStation() {
  const [state, setState] = useState<State>({ cars: [], guests: [], pickups: [] });
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try { setState(await getState()); }
    catch (e) { setError((e as Error).message); }
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError('');
    try { await action(); }
    catch (e) { setError((e as Error).message); }
    await refresh();
  };

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  return { ...state, error, run };
}