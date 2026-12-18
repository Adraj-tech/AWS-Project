import { test } from "node:test";
import assert from "node:assert/strict";
import { connectionStatus, guestStatus, toMinutes } from "../src/core/planner.mjs";

const normal = { min: 5, max: 10 };

test("connection safe hai jab worst case bhi fit ho", () => {
  const s = connectionStatus({ arrival: 600, departure: 620, platform: normal });
  assert.equal(s, "safe");
});

test("connection risk hai jab sirf best case fit ho", () => {
  // best 605 <= 608, worst 610 > 608
  const s = connectionStatus({ arrival: 600, departure: 608, platform: normal });
  assert.equal(s, "risk");
});

test("connection missed hai jab best case bhi fit na ho", () => {
  const s = connectionStatus({ arrival: 600, departure: 603, platform: normal });
  assert.equal(s, "missed");
});

test("delay se connection missed ho jaata hai", () => {
  const guest = { guestId: "g1", elderly: false, wheelchair: false };
  const legs = [
    { legNo: 1, to: "DDU", eta: toMinutes("10:00"), delayMin: 180, guestId: "g1" },
    { legNo: 2, to: "Patna", eta: toMinutes("10:20"), delayMin: 0, guestId: "g1" },
  ];
  const r = guestStatus(guest, legs);
  assert.equal(r.status, "missed");
});

test("buzurg ko zyada platform time milta hai", () => {
  const guest = { guestId: "g2", elderly: true, wheelchair: false };
  const legs = [
    { legNo: 1, to: "DDU", eta: toMinutes("10:00"), delayMin: 0, guestId: "g2" },
    { legNo: 2, to: "Patna", eta: toMinutes("10:12"), delayMin: 0, guestId: "g2" },
  ];
  // normal (5-10) mein safe hota, buzurg (10-20) mein risk
  assert.equal(guestStatus(guest, legs).status, "risk");
});