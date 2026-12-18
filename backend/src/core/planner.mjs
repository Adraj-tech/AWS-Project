import { solve } from "./solver.mjs";

// "14:30" -> 870
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// Platform badalne ka time range. Buzurg ya wheelchair ho to zyada.
export function platformTime(guest) {
  return guest.elderly || guest.wheelchair ? { min: 10, max: 20 } : { min: 5, max: 10 };
}

// Ek connection (leg i -> leg i+1) ka status.
// arrival: pichli train ka actual/estimated arrival (eta + delay)
// departure: agli train ka departure (eta + delay)
// staleMargin: delay purana ho to extra minutes ka buffer
export function connectionStatus({ arrival, departure, staleMargin = 0, platform }) {
  const bestCase = arrival + platform.min <= departure;
  const worstCase = arrival + staleMargin + platform.max <= departure;
  if (worstCase) return "safe";
  if (bestCase) return "risk";
  return "missed";
}

const severity = { safe: 0, risk: 1, missed: 2 };

// Mehman ki saari legs ka overall status (sabse kharab connection)
export function guestStatus(guest, legs, { staleMargin = 0 } = {}) {
  const sorted = [...legs].sort((a, b) => a.legNo - b.legNo);
  const platform = platformTime(guest);
  let worst = "safe";
  const connections = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    const status = connectionStatus({
      arrival: cur.eta + (cur.delayMin ?? 0),
      departure: next.eta + (next.delayMin ?? 0),
      staleMargin,
      platform,
    });
    connections.push({ from: cur.to, to: next.to, status });
    if (severity[status] > severity[worst]) worst = status;
  }

  return { guestId: guest.guestId, status: worst, connections };
}

// Pura plan: solver se gaadi, aur har mehman ka connection status
export function planWedding({ guests, legs, cars, keepApart = [], staleMargin = 0 }) {
  const plan = solve({ guests, cars, keepApart });

  const statuses = guests.map((g) =>
    guestStatus(g, legs.filter((l) => l.guestId === g.guestId), { staleMargin })
  );

  return { ...plan, statuses };
}