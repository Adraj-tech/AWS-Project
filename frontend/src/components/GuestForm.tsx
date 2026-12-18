import { useState } from 'react';
import { addGuest } from '../api/client';

const empty = { name: '', count: 1, train: '', arrival: '', elderly: false, wheelchair: false };

export default function GuestForm({ run }: { run: (a: () => Promise<unknown>) => void }) {
  const [g, setG] = useState(empty);
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => addGuest(g)); setG(empty); }}>
      <h2>Add guests</h2>
      <label>Family or guest name
        <input required placeholder="Sharma family" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
      </label>
      <div className="row">
        <label>People
          <input type="number" min={1} max={12} value={g.count} onChange={(e) => setG({ ...g, count: Number(e.target.value) })} />
        </label>
        <label>Train
          <input required placeholder="12394 Rajendranagar" value={g.train} onChange={(e) => setG({ ...g, train: e.target.value })} />
        </label>
      </div>
      <label>Arrival time
        <input required type="time" value={g.arrival} onChange={(e) => setG({ ...g, arrival: e.target.value })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={g.elderly} onChange={(e) => setG({ ...g, elderly: e.target.checked })} />
        Elderly guest
      </label>
      <label className="check">
        <input type="checkbox" checked={g.wheelchair} onChange={(e) => setG({ ...g, wheelchair: e.target.checked })} />
        Needs wheelchair space
      </label>
      <button>Add guests</button>
    </form>
  );
}