// Purani delay info ki pehchaan: delay daalne ke baad MAX_AGE_MIN se zyada ho gaya aur
// kisi ne dobara update nahi kiya. Dhund (fog) mein train ka time jaldi badalta hai.
export const MAX_AGE_MIN = 30;

export function staleLegs(legs, now = Date.now(), maxAgeMin = MAX_AGE_MIN) {
  return legs.filter(
    (l) =>
      l.type === 'leg' &&
      l.legNo === 1 &&
      (l.delayMin ?? 0) > 0 &&
      l.delayAt &&
      !l.staleAlerted &&
      now - Date.parse(l.delayAt) > maxAgeMin * 60000
  );
}

export function staleMessage(l, guestName, now = Date.now()) {
  const age = Math.round((now - Date.parse(l.delayAt)) / 60000);
  return `${guestName}: train ${l.trainNo} ka +${l.delayMin} min delay ${age} min purana hai. Dobara check karke update karo.`;
}