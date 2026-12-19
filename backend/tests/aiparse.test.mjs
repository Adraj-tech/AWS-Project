import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanDelays,
  cleanGuests,
  extractJson,
  MAX_TEXT,
  parseWithModel,
} from "../src/core/aiparse.mjs";

test("extractJson: seedha JSON array padh leta hai", () => {
  assert.deepEqual(extractJson('[{"a":1}]'), [{ a: 1 }]);
});

test("extractJson: ```json fence aur aas paas ka text hata deta hai", () => {
  const text = 'Ye lo jawab:\n```json\n[{"train":"12345","delayMin":90}]\n```\nUmeed hai kaam aayega.';
  assert.deepEqual(extractJson(text), [{ train: "12345", delayMin: 90 }]);
});

test("extractJson: kharab ya array nahi to null deta hai", () => {
  assert.equal(extractJson("koi JSON nahi"), null);
  assert.equal(extractJson("[abc"), null);
  assert.equal(extractJson("[not json]"), null);
  assert.equal(extractJson(undefined), null);
});

test("cleanGuests: adhoora ya galat guest hat jaata hai, extra fields nahi jaate", () => {
  const out = cleanGuests([
    { name: "Sharma ji", count: 3, train: "12301 Rajdhani", arrival: "10:15", elderly: true, role: "admin" },
    { name: "", count: 2, train: "12301", arrival: "10:15" }, // naam khali
    { name: "Dadi", count: 2, train: "", arrival: "10:15" }, // train nahi
    { name: "Mama", count: 2, train: "12301", arrival: "25-30" }, // time galat
    { name: "Chacha", count: 0, train: "12301", arrival: "10:15" }, // count 0
    { name: "Bua", count: 13, train: "12301", arrival: "10:15" }, // count bahut zyada
    null,
  ]);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], {
    name: "Sharma ji",
    count: 3,
    train: "12301 Rajdhani",
    arrival: "10:15",
    elderly: true,
    wheelchair: false,
  });
});

test("cleanGuests: doosri train tabhi rakhi jaati hai jab departure2 sahi ho", () => {
  const base = { name: "Verma ji", count: 2, train: "12301", arrival: "10:00" };
  const [ok] = cleanGuests([{ ...base, train2: "63001 Passenger", departure2: "10:40" }]);
  assert.equal(ok.train2, "63001 Passenger");
  assert.equal(ok.departure2, "10:40");

  const [bad] = cleanGuests([{ ...base, train2: "63001 Passenger", departure2: "jaldi" }]);
  assert.equal(bad.train2, undefined);
  assert.equal(bad.departure2, undefined);
});

test("cleanDelays: train number mein sirf digits, galat delay hat jaate hain", () => {
  const out = cleanDelays([
    { train: "Train 12301", delayMin: 90 },
    { train: "12", delayMin: 30 }, // bahut chhota number
    { train: "12302", delayMin: -5 }, // negative
    { train: "12303", delayMin: 9999 }, // bahut zyada
    { train: "12304", delayMin: 12.5 }, // integer nahi
    { train: "12305", delayMin: "abc" },
  ]);
  assert.deepEqual(out, [{ train: "12301", delayMin: 90 }]);
});

test("parseWithModel: guests aur delay dono sahi chalte hain (fake model se)", async () => {
  const guestsModel = async () =>
    '```json\n[{"name":"Sharma ji","count":2,"train":"12301","arrival":"09:30","elderly":false,"wheelchair":true}]\n```';
  const g = await parseWithModel("guests", "Sharma ji 2 log 12301 9:30 baje", guestsModel);
  assert.equal(g.status, 200);
  assert.equal(g.body.guests.length, 1);
  assert.equal(g.body.guests[0].wheelchair, true);

  const delayModel = async () => '[{"train":"12301","delayMin":150}]';
  const d = await parseWithModel("delay", "12301 2.5 ghante late", delayModel);
  assert.equal(d.status, 200);
  assert.deepEqual(d.body.delays, [{ train: "12301", delayMin: 150 }]);
});

test("parseWithModel: galat kind 400, khali text 400, samajh na aaye to 422, text kata hua", async () => {
  const never = async () => {
    throw new Error("model nahi bulana chahiye");
  };
  assert.equal((await parseWithModel("hack", "text", never)).status, 400);
  assert.equal((await parseWithModel("guests", "   ", never)).status, 400);

  const rambling = async () => "Mujhe samajh nahi aaya.";
  assert.equal((await parseWithModel("guests", "kuch bhi", rambling)).status, 422);

  let seen = "";
  const spy = async ({ text }) => {
    seen = text;
    return "[]";
  };
  await parseWithModel("delay", "x".repeat(MAX_TEXT + 500), spy);
  assert.equal(seen.length, MAX_TEXT);
});