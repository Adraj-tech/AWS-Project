// TODO: safe / risk / missed logic (Fog part)
// Alert sirf tab banta hai jab kisi mehman ka status pichhle check se badle.
// prevStatuses: { guestId: "safe" | "risk" | "missed" } (pichhla saved status)
// newStatuses:  planWedding() se aaya statuses array
// alternatives: { guestId: [{ trainNo, departs }] } agli trains ki list (optional)

const LABEL = {
  safe: "safe",
  risk: "risk (connection khatre mein)",
  missed: "missed (connection chhoot jayega)",
};

export function buildAlerts({ prevStatuses = {}, newStatuses, guests, alternatives = {} }) {
  const nameOf = Object.fromEntries(guests.map((g) => [g.guestId, g.name]));
  const alerts = [];

  for (const s of newStatuses) {
    const before = prevStatuses[s.guestId] ?? "safe";
    if (s.status === before) continue; // level nahi badla, koi alert nahi

    const options = alternatives[s.guestId] ?? [];
    alerts.push({
      guestId: s.guestId,
      name: nameOf[s.guestId],
      from: before,
      to: s.status,
      message: `${nameOf[s.guestId]}: ${LABEL[before]} se ${LABEL[s.status]} ho gaya.`,
      nextTrains: s.status === "safe" ? [] : options,
    });
  }

  return alerts;
}