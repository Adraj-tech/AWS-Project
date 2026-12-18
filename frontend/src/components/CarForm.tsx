import { useState } from 'react';
import { addCar } from '../api/client';

const empty = { name: '', driver: '', seats: 4, wheelchair: false };

export default function CarForm({ run }: { run: (a: () => Promise<unknown>) => void }) {
  const [car, setCar] = useState(empty);
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => addCar(car)); setCar(empty); }}>
      <h2>Add a car</h2>
      <label>Car name
        <input required placeholder="White Innova" value={car.name} onChange={(e) => setCar({ ...car, name: e.target.value })} />
      </label>
      <div className="row">
        <label>Driver
          <input required placeholder="Raju" value={car.driver} onChange={(e) => setCar({ ...car, driver: e.target.value })} />
        </label>
        <label>Seats
          <input type="number" min={1} max={12} value={car.seats} onChange={(e) => setCar({ ...car, seats: Number(e.target.value) })} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={car.wheelchair} onChange={(e) => setCar({ ...car, wheelchair: e.target.checked })} />
        Has wheelchair space
      </label>
      <button>Add car</button>
    </form>
  );
}