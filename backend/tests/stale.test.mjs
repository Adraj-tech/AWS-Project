import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_AGE_MIN, staleLegs, staleMessage } from "../src/core/stale.mjs";

const now = Date.parse("2026-12-19T12:00:00Z");
const minsAgo = (m) => new Date(now - m * 60000).toISOString();
const leg = (extra = {}) => ({
  type: "leg",
  legNo: 1,
  guestId: "g1",
  trainNo: "12301",
  delayMin: 90,
  delayAt: minsAgo(45),
  ...extra,
});

test("sirf purani, delay wali, pehli leg jisko alert nahi gaya wahi stale hai", () => {
  const legs = [
    leg({ SK: "LEG#g1#1" }), // stale
    leg({ SK: "fresh", delayAt: minsAgo(10) }), // abhi ka update
    leg({ SK: "nodelay", delayMin: 0 }), // delay nahi
    leg({ SK: "leg2", legNo: 2 }), // doosri leg
    leg({ SK: "alerted", staleAlerted: true }), // alert ja chuka
    leg({ SK: "nodate", delayAt: undefined }), // delay kab daala pata nahi
  ];
  const out = staleLegs(legs, now);
  assert.equal(out.length, 1);
  assert.equal(out[0].SK, "LEG#g1#1");
});

test("theek 30 minute purani delay stale nahi, usse zyada stale hai", () => {
  assert.equal(MAX_AGE_MIN, 30);
  assert.equal(staleLegs([leg({ delayAt: minsAgo(30) })], now).length, 0);
  assert.equal(staleLegs([leg({ delayAt: minsAgo(31) })], now).length, 1);
  // custom limit
  assert.equal(staleLegs([leg({ delayAt: minsAgo(10) })], now, 5).length, 1);
});

test("staleMessage mein naam, train, delay aur umar hoti hai", () => {
  const msg = staleMessage(leg(), "Sharma ji", now);
  assert.match(msg, /Sharma ji/);
  assert.match(msg, /12301/);
  assert.match(msg, /\+90 min/);
  assert.match(msg, /45 min purana/);
});