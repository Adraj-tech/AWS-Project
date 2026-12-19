import { claim } from '../api/client';
import { useStation } from '../api/useStation';
import Chip from '../components/Chip';
import { byArrival, effectiveArrival } from '../lib/time';

export default function Driver({ carId }: { carId: string }) {
  const { cars, guests, pickups, error, run } = useStation();
  const car = cars.find((c) => c.carId === carId);

  // Pickups ko effective arrival (original + delay) se sort karo, jo pehle aaye wo upar
  const rows = pickups
    .filter((p) => p.carId === carId)
    .map((p) => ({ p, g: guests.find((x) => x.guestId === p.guestId) }))
    .filter((r): r is { p: typeof r.p; g: NonNullable<typeof r.g> } => !!r.g)
    .sort((a, b) => byArrival(a.g, b.g));

  return (
    <section>
      <a className="back" href="#">← Host screen</a>
      <h2>{car ? `${car.driver}, ${car.name}` : 'Car not found'}</h2>
      {error && <p className="error">{error}</p>}
      {rows.length === 0 ? (
        <p className="empty">No pickups for this car yet.</p>
      ) : (
        <div className="list">
          {rows.map(({ p, g }) => (
            <div className="card" key={p.pickupId}>
              <h3>{g.name} <span className="meta">({g.count})</span></h3>
              <p className="meta">
                {g.train}, arrives {effectiveArrival(g)}
                {!!g.delayMin && <> (pehle {g.arrival})</>}
              </p>
              <div className="chips">
                {!!g.delayMin && <Chip tone="warn">Late {g.delayMin} min</Chip>}
                {g.elderly && <Chip>Elderly</Chip>}
                {g.wheelchair && <Chip>Wheelchair</Chip>}
              </div>
              <button
                className="big"
                disabled={p.status === 'claimed'}
                onClick={() => run(() => claim(p))}
              >
                {p.status === 'claimed' ? 'Claimed' : 'Claim this pickup'}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}