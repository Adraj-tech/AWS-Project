import { useEffect, useState } from 'react';
import {
  addDelay,
  getWedding,
  getWeddings,
  isValidWedding,
  makePlan,
  removeCar,
  removeGuest,
  removeWedding,
  setWedding,
  type WeddingSummary,
} from '../api/client';
import { useStation } from '../api/useStation';
import CarForm from '../components/CarForm';
import Chip from '../components/Chip';
import GuestForm from '../components/GuestForm';
import PasteDelay from '../components/PasteDelay';
import PasteGuests from '../components/PasteGuests';
import { byArrival, effectiveArrival } from '../lib/time';

const riskTone = { safe: 'ok', risk: 'warn', missed: 'bad' } as const;

export default function Host() {
  const { cars, guests, pickups, error, run } = useStation();
  const current = getWedding();
  const [draft, setDraft] = useState(current);
  const [weddings, setWeddings] = useState<WeddingSummary[]>([]);
  const [wError, setWError] = useState('');

  const people = guests.reduce((n, g) => n + g.count, 0);
  const assigned = pickups.length;
  const late = guests.filter((g) => g.delayMin > 0).length;
  const sortedGuests = [...guests].sort(byArrival);

  const used = (carId: string) =>
    pickups
      .filter((p) => p.carId === carId)
      .reduce((n, p) => n + (guests.find((g) => g.guestId === p.guestId)?.count ?? 0), 0);

  const copyLink = (carId: string) =>
    navigator.clipboard?.writeText(`${location.origin}${location.pathname}#driver/${carId}`);

  const loadWeddings = () =>
    getWeddings()
      .then((w) => {
        setWeddings(w);
        setWError('');
      })
      .catch((e: Error) => setWError(e.message));

  useEffect(() => {
    loadWeddings();
  }, []);

  const openWedding = (weddingId: string) => {
    setWedding(weddingId);
    location.reload();
  };

  const switchWedding = (e: React.FormEvent) => {
    e.preventDefault();
    const v = draft.trim();
    if (!isValidWedding(v)) {
      window.alert('Wedding ID sirf letters, numbers aur - ka ho (40 characters tak)');
      return;
    }
    openWedding(v);
  };

  const deleteWedding = async (weddingId: string) => {
    if (!window.confirm(`Wedding "${weddingId}" aur uska sara data delete karna hai?`)) return;
    try {
      await removeWedding(weddingId);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status !== 409) {
        setWError((e as Error).message);
        return;
      }
      if (!window.confirm(`"${weddingId}" mein claimed pickups hain. Phir bhi poori wedding delete karni hai?`)) {
        return;
      }
      try {
        await removeWedding(weddingId, true);
      } catch (err) {
        setWError((err as Error).message);
        return;
      }
    }
    if (weddingId === current) {
      setWedding('w1');
      location.reload();
    } else {
      loadWeddings();
    }
  };

  return (
    <>
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h2>Wedding: {current}</h2>
        <form className="row" onSubmit={switchWedding}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Wedding ID (jaise w2)"
          />
          <button>Is wedding par jao</button>
        </form>
      </section>

      <section className="card">
        <div className="head">
          <h2>Saari weddings</h2>
          <button className="ghost small" onClick={loadWeddings}>Refresh</button>
        </div>
        {wError && <p className="error">{wError}</p>}
        {weddings.length === 0 ? (
          <p className="empty">Koi wedding nahi mili.</p>
        ) : (
          <div className="list">
            {weddings.map((w) => (
              <div className="card item" key={w.weddingId}>
                <div>
                  <h3>
                    {w.weddingId}{' '}
                    {w.weddingId === current && <span className="meta">(abhi yahi)</span>}
                  </h3>
                  <p className="meta">
                    {w.guests} mehman, {w.cars} gaadi
                  </p>
                </div>
                <div className="actions">
                  <button
                    className="ghost small"
                    disabled={w.weddingId === current}
                    onClick={() => openWedding(w.weddingId)}
                  >
                    Kholo
                  </button>
                  <button className="ghost small" onClick={() => deleteWedding(w.weddingId)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="stats">
        <div className="stat"><b>{cars.length}</b><span>Cars</span></div>
        <div className="stat"><b>{people}</b><span>Guests</span></div>
        <div className="stat"><b>{assigned}/{guests.length}</b><span>Assigned</span></div>
        <div className="stat"><b>{late}</b><span>Running late</span></div>
      </div>

      <div className="grid">
        <CarForm run={run} />
        <GuestForm run={run} />
      </div>

      <section>
        <h2>AI helper</h2>
        <div className="grid">
          <PasteGuests run={run} />
          <PasteDelay guests={guests} run={run} />
        </div>
      </section>

      <section>
        <h2>Cars</h2>
        {cars.length === 0 ? (
          <p className="empty">No cars yet. Add your first car above.</p>
        ) : (
          <div className="list">
            {cars.map((c) => (
              <div className="card item" key={c.carId}>
                <div>
                  <h3>{c.name}</h3>
                  <p className="meta">Driver: {c.driver}</p>
                  <div className="chips">
                    {c.wheelchair && <Chip>Wheelchair space</Chip>}
                    <Chip>{used(c.carId)}/{c.seats} seats used</Chip>
                  </div>
                  <div className="bar">
                    <i style={{ width: `${Math.min(100, (used(c.carId) / c.seats) * 100)}%` }} />
                  </div>
                </div>
                <div className="actions">
                  <a className="btn ghost small" href={`#driver/${c.carId}`}>Driver screen</a>
                  <button className="ghost small" onClick={() => copyLink(c.carId)}>Copy link</button>
                  <button
                    className="ghost small"
                    onClick={() => window.confirm(`${c.name} gaadi hatani hai?`) && run(() => removeCar(c.carId))}
                  >
                    Hatao
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="head">
          <h2>Pickup plan</h2>
          <button onClick={() => run(makePlan)} disabled={!cars.length || !guests.length}>
            Make plan
          </button>
        </div>
        {guests.length === 0 ? (
          <p className="empty">Add guests to see their pickups here.</p>
        ) : (
          <div className="list">
            {sortedGuests.map((g) => {
              const p = pickups.find((x) => x.guestId === g.guestId);
              const car = cars.find((c) => c.carId === p?.carId);
              return (
                <div className="card item" key={g.guestId}>
                  <div>
                    <h3>
                      {g.name} <span className="meta">({g.count})</span>
                    </h3>
                    <p className="meta">
                      {g.train}, arrives {effectiveArrival(g)}
                      {g.delayMin > 0 && <> (pehle {g.arrival})</>}
                    </p>
                    {g.train2 && <p className="meta">Then {g.train2}, leaves {g.departure2}</p>}
                    <div className="chips">
                      {g.elderly && <Chip>Elderly</Chip>}
                      {g.wheelchair && <Chip>Wheelchair</Chip>}
                      {g.delayMin > 0 && <Chip tone="warn">Late {g.delayMin} min</Chip>}
                      {p?.risk && <Chip tone={riskTone[p.risk]}>{p.risk}</Chip>}
                      {car ? (
                        <Chip tone={p!.status === 'claimed' ? 'ok' : ''}>
                          {car.name}, {p!.status}
                        </Chip>
                      ) : (
                        <Chip tone="bad">Not assigned</Chip>
                      )}
                    </div>
                  </div>
                  <div className="actions">
                    <button className="ghost small" onClick={() => run(() => addDelay(g.guestId, 30))}>
                      +30 min late
                    </button>
                    <button
                      className="ghost small"
                      onClick={() => window.confirm(`${g.name} ko hatana hai?`) && run(() => removeGuest(g.guestId))}
                    >
                      Hatao
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}