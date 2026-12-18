import { test } from "node:test";
import assert from "node:assert/strict";
import { solve } from "../src/core/solver.mjs";

const car = (carId, seats, wheelchairSpace = false, heater = false) => ({ carId, seats, wheelchairSpace, heater });
const guest = (guestId, count, extra = {}) => ({ guestId, name: guestId, count, ...extra });

test("buzurg aur wheelchair wale pehle plan hote hain", () => {
  const r = solve({
    guests: [guest("young", 3), guest("dadi", 1, { wheelchair: true, elderly: true })],
    cars: [car("A", 4, true, true), car("B", 3)],
  });
  const dadi = r.assignments.find((a) => a.guestId === "dadi");
  assert.equal(dadi.carId, "A");
});

test("wheelchair guest sirf wheelchairSpace wali gaadi mein jaata hai", () => {
  const r = solve({
    guests: [guest("dadi", 1, { wheelchair: true })],
    cars: [car("A", 5), car("B", 4, true)],
  });
  assert.equal(r.assignments[0].carId, "B");
});

test("family ek hi gaadi mein rehti hai", () => {
  const r = solve({
    guests: [guest("sharma", 4)],
    cars: [car("A", 3), car("B", 4)],
  });
  assert.equal(r.assignments.length, 1);
  assert.equal(r.assignments[0].carId, "B");
  assert.equal(r.assignments[0].seatsUsed, 4);
});

test("keepApart wale do uncle alag gaadi mein jaate hain", () => {
  const r = solve({
    guests: [guest("uncle1", 1), guest("uncle2", 1)],
    cars: [car("A", 4), car("B", 4)],
    keepApart: [["uncle1", "uncle2"]],
  });
  const cars = r.assignments.map((a) => a.carId);
  assert.notEqual(cars[0], cars[1]);
});

test("seats kam hon to saaf reason aata hai", () => {
  const r = solve({
    guests: [guest("big", 6)],
    cars: [car("A", 4)],
  });
  assert.equal(r.unassigned.length, 1);
  assert.equal(r.unassigned[0].reason, "not enough seats");
});

test("wheelchair gaadi nahi bachi to reason batata hai", () => {
  const r = solve({
    guests: [guest("dadi", 1, { wheelchair: true })],
    cars: [car("A", 4)],
  });
    assert.equal(r.unassigned[0].reason, "no wheelchair-space car left");
});