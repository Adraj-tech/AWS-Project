import { useState } from 'react';
import { addGuest } from '../api/client';

const empty = { name: '', count: 1, train: '', arrival: '', elderly: false, wheelchair: false, train2: '', departure2: '' };

export default function GuestForm({ run }: { run: (a: () => Promise<unknown>) => void }) {
  const [g, setG] = useState(empty);
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => addGuest(g.train2 && g.departure2 ? g : { ...g, train2: undefined, departure2: undefined })); setG(empty); }}>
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
      <details>
        <summary>Guest changes trains? (optional)</summary>
        <p className="meta">Add the next train and when it leaves. If this train runs late, we warn you when the change becomes risky (safe, risk or missed).</p>
        <div className="row">
          <label>Next train
            <input placeholder="12301 Howrah Rajdhani" value={g.train2} onChange={(e) => setG({ ...g, train2: e.target.value })} />
          </label>
          <label>It leaves at
            <input type="time" value={g.departure2} onChange={(e) => setG({ ...g, departure2: e.target.value })} />
          </label>
        </div>
      </details>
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