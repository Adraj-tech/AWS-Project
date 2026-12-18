// TODO: seating solver (Shaadi part)
// 
// Rules:
// - Har guest group ek hi gaadi mein jayega (family saath).
// - Wheelchair wale guest ko wheelchairSpace wali gaadi chahiye.
// - Buzurg aur wheelchair pehle plan honge.
// - keepApart: [[guestIdA, guestIdB], ...] ek gaadi mein nahi baithenge.

const priority = (g) => (g.wheelchair ? 2 : 0) + (g.elderly ? 1 : 0);

export function solve({ guests, cars, keepApart = [] }) {
  const state = new Map(
    cars.map((c) => [
      c.carId,
      { carId: c.carId, seats: c.seats, wheel: c.wheelchairSpace ? 1 : 0, heater: !!c.heater, members: [] },
    ])
  );

  const apartConflict = (car, guestId) =>
    keepApart.some(
      ([a, b]) =>
        (a === guestId && car.members.some((m) => m.guestId === b)) ||
        (b === guestId && car.members.some((m) => m.guestId === a))
    );

  const sorted = [...guests].sort((a, b) => priority(b) - priority(a) || b.count - a.count);
  const assignments = [];
  const unassigned = [];

  for (const g of sorted) {
    const candidates = [...state.values()].filter((car) => {
      if (car.seats < g.count) return false;
      if (g.wheelchair && car.wheel < 1) return false;
      return !apartConflict(car, g.guestId);
    });

    if (candidates.length === 0) {
      unassigned.push({ guestId: g.guestId, reason: explain(g, state, keepApart) });
      continue;
    }

    // Buzurg/wheelchair ko heater wali gaadi pehle, phir sabse kam bachi seats (best fit)
    candidates.sort((a, b) => {
      if (priority(g) > 0 && a.heater !== b.heater) return a.heater ? -1 : 1;
      return a.seats - b.seats;
    });

    const car = candidates[0];
    car.seats -= g.count;
    if (g.wheelchair) car.wheel -= 1;
    car.members.push(g);
    assignments.push({ carId: car.carId, guestId: g.guestId, seatsUsed: g.count });
  }

  return {
    assignments,
    unassigned,
    cars: [...state.values()].map(({ carId, seats, wheel }) => ({ carId, seatsLeft: seats, wheelLeft: wheel })),
  };
}

function explain(g, state, keepApart) {
  const all = [...state.values()];
  if (g.wheelchair && all.every((c) => c.wheel < 1)) return "no wheelchair-space car left";
  if (all.every((c) => c.seats < g.count)) return "not enough seats";
  const blocked = all.every((c) =>
    c.members.some((m) =>
      keepApart.some(([a, b]) => (a === g.guestId && b === m.guestId) || (b === g.guestId && a === m.guestId))
    )
  );
  if (blocked) return "keep-apart rule is blocking";
  return "no car fits";
}
