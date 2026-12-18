import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAlerts } from "../src/core/alert.mjs";

const guests = [{ guestId: "g1", name: "Sharma ji" }, { guestId: "g2", name: "Dadi" }];

test("status badalne par alert banta hai", () => {
  const alerts = buildAlerts({
    prevStatuses: { g1: "safe" },
    newStatuses: [{ guestId: "g1", status: "risk" }],
    guests,
  });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].from, "safe");
  assert.equal(alerts[0].to, "risk");
});

test("same status par koi alert nahi", () => {
  const alerts = buildAlerts({
    prevStatuses: { g1: "risk" },
    newStatuses: [{ guestId: "g1", status: "risk" }],
    guests,
  });
  assert.equal(alerts.length, 0);
});

test("pehli baar safe ho to alert nahi, missed ho to alert", () => {
  const alerts = buildAlerts({
    prevStatuses: {},
    newStatuses: [
      { guestId: "g1", status: "safe" },
      { guestId: "g2", status: "missed" },
    ],
    guests,
  });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].guestId, "g2");
});

test("risk ya missed alert mein agli trains bhi aati hain", () => {
  const alerts = buildAlerts({
    prevStatuses: {},
    newStatuses: [{ guestId: "g2", status: "missed" }],
    guests,
    alternatives: { g2: [{ trainNo: "12345", departs: "11:10" }] },
  });
  assert.deepEqual(alerts[0].nextTrains, [{ trainNo: "12345", departs: "11:10" }]);
});