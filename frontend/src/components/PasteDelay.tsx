import { useState } from 'react';
import { addDelay, parseDelayText, type Guest, type ParsedDelay } from '../api/client';

// Railway ka SMS ya WhatsApp message paste karo. Us train ke saare guests ka delay ek saath badalta hai.
export default function PasteDelay({ guests, run }: { guests: Guest[]; run: (a: () => Promise<unknown>) => void }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<ParsedDelay[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const onTrain = (d: ParsedDelay) => guests.filter((g) => g.train.includes(d.train));
  // Message mein "total" delay hota hai. Isliye pehle se daale gaye delay ka fark hi jodte hain.
  const changes = (found ?? []).flatMap((d) =>
    onTrain(d).map((g) => ({ g, to: d.delayMin, by: d.delayMin - g.delayMin }))
  ).filter((c) => c.by !== 0);

  const extract = async () => {
    setBusy(true);
    setMsg('');
    try {
      const d = await parseDelayText(text);
      setFound(d);
      if (!d.length) setMsg('No train delay found in that message.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    const list = changes;
    setFound(null);
    setText('');
    run(async () => { for (const c of list) await addDelay(c.g.guestId, c.by); });
  };

  return (
    <section className="card">
      <h2>Paste a train update</h2>
      <p className="meta">
        Paste a railway SMS or a WhatsApp forward. AI finds the train and the delay, and you confirm the change for every guest on that train.
      </p>
      <textarea
        rows={3}
        maxLength={3000}
        placeholder="12394 Rajendranagar Exp running late by 1 hr 35 min due to fog"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="button" onClick={extract} disabled={busy || !text.trim()}>
        {busy ? 'Reading...' : 'Find delay with AI'}
      </button>
      {msg && <p className="error">{msg}</p>}
      {found?.map((d) => (
        <p className="meta" key={d.train}>
          Train {d.train}: {d.delayMin} min late. {onTrain(d).length ? `${onTrain(d).length} guest family on this train.` : 'No guest is on this train.'}
        </p>
      ))}
      {changes.length > 0 && (
        <>
          {changes.map((c) => (
            <p className="meta" key={c.g.guestId}>{c.g.name}: delay {c.g.delayMin} min to {c.to} min</p>
          ))}
          <button type="button" onClick={apply}>Apply to {changes.length} guest{changes.length > 1 ? 's' : ''}</button>
        </>
      )}
    </section>
  );
}