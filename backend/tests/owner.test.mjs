import { test } from "node:test";
import assert from "node:assert/strict";
import { authorizeWedding } from "../src/db/owner.mjs";

// Asli DynamoDB nahi chahiye: deps se fake get/create/adopt dete hain.
const conflict = () => Object.assign(new Error("exists"), { name: "ConditionalCheckFailedException" });

test("login nahi (sub nahi) to 401", async () => {
  const r = await authorizeWedding("w1", null, {
    deps: { get: async () => assert.fail("DB nahi chhuna chahiye") },
  });
  assert.deepEqual(r, { ok: false, status: 401, message: "login required" });
});

test("wedding nahi hai: createIfMissing par ban jaati hai, warna 404", async () => {
  let created;
  const deps = {
    get: async () => null,
    create: async (id, data) => {
      created = { id, data };
    },
  };
  const r = await authorizeWedding("w9", "userA", { deps });
  assert.equal(r.ok, true);
  assert.equal(created.id, "w9");
  assert.equal(created.data.ownerSub, "userA");

  const r2 = await authorizeWedding("w9", "userA", { createIfMissing: false, deps });
  assert.equal(r2.status, 404);
});

test("apni wedding par seedha ok, adopt nahi hota", async () => {
  const deps = {
    get: async () => ({ ownerSub: "userA" }),
    adopt: async () => assert.fail("adopt nahi hona chahiye"),
  };
  assert.deepEqual(await authorizeWedding("w1", "userA", { deps }), { ok: true });
});

test("purani wedding (owner nahi) ko pehla login karne wala apna bana leta hai", async () => {
  let adoptedBy;
  const deps = {
    get: async () => ({ name: "Purani" }), // ownerSub nahi
    adopt: async (id, sub) => {
      adoptedBy = sub;
    },
  };
  const r = await authorizeWedding("w1", "userB", { deps });
  assert.equal(r.ok, true);
  assert.equal(adoptedBy, "userB");

  // Race: ek aur host ne usi pal adopt kar li to 403
  const lost = await authorizeWedding("w1", "userC", {
    deps: {
      get: async () => ({ name: "Purani" }),
      adopt: async () => {
        throw conflict();
      },
    },
  });
  assert.equal(lost.status, 403);
});

test("doosre host ki wedding par 403", async () => {
  const deps = {
    get: async () => ({ ownerSub: "userA" }),
    adopt: async () => assert.fail("kisi aur ki wedding adopt nahi hoti"),
  };
  const r = await authorizeWedding("w1", "userB", { deps });
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});