import { test } from "node:test";
import assert from "node:assert/strict";
import { buildClaimTransaction, claimPickupInDb } from "../src/db/claims.mjs";

const args = {
  weddingId: "w1",
  pickupId: "p1",
  carId: "A",
  claim: { driverId: "raju", expectedVersion: 1, seatsNeeded: 4 },
};

test("transaction pickup ko version aur open status par check karta hai", () => {
  const tx = buildClaimTransaction(args);
  const pickup = tx.TransactItems[0].Update;
  assert.equal(pickup.Key.PK, "WEDDING#w1");
  assert.equal(pickup.Key.SK, "PICKUP#p1");
  assert.equal(pickup.ConditionExpression, "#version = :expected AND #status = :open");
  assert.equal(pickup.ExpressionAttributeValues[":expected"], 1);
  assert.equal(pickup.ExpressionAttributeValues[":newVersion"], 2);
});

test("transaction gaadi ki free seats ghatata hai aur kam hon to fail karta hai", () => {
  const tx = buildClaimTransaction(args);
  const car = tx.TransactItems[1].Update;
  assert.equal(car.Key.SK, "CAR#A");
  assert.equal(car.ConditionExpression, "#seatsFree >= :n");
  assert.equal(car.ExpressionAttributeValues[":n"], 4);
});

test("pickup condition fail ho to 'already claimed' reason aata hai", async () => {
  const fakeSend = async () => {
    const err = new Error("canceled");
    err.name = "TransactionCanceledException";
    err.CancellationReasons = [{ Code: "ConditionalCheckFailed" }, { Code: "None" }];
    throw err;
  };
  const r = await claimPickupInDb(args, fakeSend);
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
  assert.match(r.reason, /already claimed/);
});

test("gaadi mein seats kam hon to 'not enough seats' reason aata hai", async () => {
  const fakeSend = async () => {
    const err = new Error("canceled");
    err.name = "TransactionCanceledException";
    err.CancellationReasons = [{ Code: "None" }, { Code: "ConditionalCheckFailed" }];
    throw err;
  };
  const r = await claimPickupInDb(args, fakeSend);
  assert.equal(r.reason, "not enough seats in car");
});

test("success par ok: true aata hai", async () => {
  const r = await claimPickupInDb(args, async () => ({}));
  assert.deepEqual(r, { ok: true });
});