import { useState } from 'react';
import { addGuest, parseGuestsText, type ParsedGuest } from '../api/client';

// WhatsApp ka message paste karo, AI guests ka draft banata hai. Host check karke hi add karta hai.
export default function PasteGuests({ run }: { run: (a: () => Promise<unknown>) => void }) {
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<ParsedGuest[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const extract = async () => {
    setBusy(true);
    setMsg('');
    try {
      const g = await parseGuestsText(text);
      setDrafts(g);
      if (!g.length) setMsg('No complete guest found. Each guest needs a name, a train and an arrival time.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const edit = (i: number, patch: Partial<ParsedGuest>) =>
    setDrafts((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const addAll = () => {
    const list = drafts;
    setDrafts([]);
    setText('');
    run(async () => { for (const g of list) await addGuest(g); });
  };

  return (
    <section className="card">
      <h2>Paste a message, add guests</h2>
      <p className="meta">
        Paste the WhatsApp message with guest details. AI makes a draft. You check it, then add. Nothing is saved before you press Add.
      </p>
      <textarea
        rows={4}
        maxLength={3000}
        placeholder="Mama ji ka parivar 4 log, 12394 se kal subah 6:40 pe aayenge, ek buzurg hain..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="button" onClick={extract} disabled={busy || !text.trim()}>
        {busy ? 'Reading...' : 'Extract with AI'}
      </button>
      {msg && <p className="error">{msg}</p>}
      {drafts.map((g, i) => (
        <div className="draft" key={i}>
          <input aria-label="Name" value={g.name} onChange={(e) => edit(i, { name: e.target.value })} />
          <input aria-label="People" type="number" min={1} max={12} value={g.count} onChange={(e) => edit(i, { count: Number(e.target.value) })} />
          <input aria-label="Train" value={g.train} onChange={(e) => edit(i, { train: e.target.value })} />
          <input aria-label="Arrival" type="time" value={g.arrival} onChange={(e) => edit(i, { arrival: e.target.value })} />
          <label className="check"><input type="checkbox" checked={g.elderly} onChange={(e) => edit(i, { elderly: e.target.checked })} />Elderly</label>
          <label className="check"><input type="checkbox" checked={g.wheelchair} onChange={(e) => edit(i, { wheelchair: e.target.checked })} />Wheelchair</label>
          <button type="button" className="ghost small" onClick={() => setDrafts((d) => d.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      {drafts.length > 0 && <button type="button" onClick={addAll}>Add {drafts.length} guest{drafts.length > 1 ? 's' : ''}</button>}
    </section>
  );
}