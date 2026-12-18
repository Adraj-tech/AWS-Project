import { test } from "node:test";
import assert from "node:assert/strict";
import { claimPickup } from "../src/db/claims.mjs";

const open = { pickupId: "p1", status: "open", version: 1, driverId: null, seats: 0 };

test("pehla claim jeetta hai aur version badhta hai", () => {
  const r = claimPickup(open, { driverId: "raju", expectedVersion: 1, seatsNeeded: 4 }, 6);
  assert.equal(r.ok, true);
  assert.equal(r.pickup.status, "claimed");
  assert.equal(r.pickup.version, 2);
  assert.equal(r.carSeatsLeft, 2);
});

test("do driver ek saath claim karein to doosra reject hota hai", () => {
  const first = claimPickup(open, { driverId: "raju", expectedVersion: 1, seatsNeeded: 4 }, 6);
  const second = claimPickup(first.pickup, { driverId: "sunil", expectedVersion: 1, seatsNeeded: 4 }, 2);
  assert.equal(second.ok, false);
  assert.equal(second.reason, "already claimed");
});

test("purane version wala claim reject hota hai", () => {
  const moved = { ...open, version: 3 };
  const r = claimPickup(moved, { driverId: "raju", expectedVersion: 1, seatsNeeded: 2 }, 6);
  assert.equal(r.ok, false);
  assert.match(r.reason, /stale version/);
});

test("seats kam hon to claim nahi hota", () => {
  const r = claimPickup(open, { driverId: "raju", expectedVersion: 1, seatsNeeded: 4 }, 3);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "not enough seats in car");
});