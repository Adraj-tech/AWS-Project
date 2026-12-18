import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { doc, TABLE, weddingKey } from "./client.mjs";

// ---- Pure logic (pehle se tested) ----
// pickup: { pickupId, status: "open" | "claimed", version, driverId, seats }
// claim:  { driverId, expectedVersion, seatsNeeded }
// carSeatsLeft: us gaadi mein abhi kitni seats bachi hain

export function claimPickup(pickup, claim, carSeatsLeft) {
  if (pickup.status !== "open") {
    return { ok: false, reason: "already claimed" };
  }
  if (pickup.version !== claim.expectedVersion) {
    return { ok: false, reason: "stale version, screen refresh karo" };
  }
  if (carSeatsLeft < claim.seatsNeeded) {
    return { ok: false, reason: "not enough seats in car" };
  }

  return {
    ok: true,
    pickup: {
      ...pickup,
      status: "claimed",
      version: pickup.version + 1,
      driverId: claim.driverId,
      seats: claim.seatsNeeded,
    },
    carSeatsLeft: carSeatsLeft - claim.seatsNeeded,
  };
}

// ---- DynamoDB transaction ----

// Transaction ka input banata hai. Koi AWS call nahi hoti, isliye test kar sakte hain.
// Item 0: pickup open ho, version match ho, tab claim karo.
// Item 1: gaadi mein itni seats bachi hon, tab seats ghatao.
export function buildClaimTransaction({ weddingId, pickupId, carId, claim }) {
  const PK = weddingKey(weddingId);

  return {
    TransactItems: [
      {
        Update: {
          TableName: TABLE,
          Key: { PK, SK: `PICKUP#${pickupId}` },
          UpdateExpression: "SET #status = :claimed, #version = :newVersion, #driverId = :driver, #seats = :n",
          ConditionExpression: "#version = :expected AND #status = :open",
          ExpressionAttributeNames: {
            "#status": "status",
            "#version": "version",
            "#driverId": "driverId",
            "#seats": "seats",
          },
          ExpressionAttributeValues: {
            ":claimed": "claimed",
            ":open": "open",
            ":expected": claim.expectedVersion,
            ":newVersion": claim.expectedVersion + 1,
            ":driver": claim.driverId,
            ":n": claim.seatsNeeded,
          },
        },
      },
      {
        Update: {
          TableName: TABLE,
          Key: { PK, SK: `CAR#${carId}` },
          UpdateExpression: "SET #seatsFree = #seatsFree - :n",
          ConditionExpression: "#seatsFree >= :n",
          ExpressionAttributeNames: { "#seatsFree": "seatsFree" },
          ExpressionAttributeValues: { ":n": claim.seatsNeeded },
        },
      },
    ],
  };
}

// DB mein claim karo. send injectable hai, taaki test mein fake send de sakein.
// Return: { ok: true } ya { ok: false, status: 409, reason }
export async function claimPickupInDb(
  { weddingId, pickupId, carId, claim },
  send = (cmd) => doc.send(cmd)
) {
  const input = buildClaimTransaction({ weddingId, pickupId, carId, claim });

  try {
    await send(new TransactWriteCommand(input));
    return { ok: true };
  } catch (err) {
    if (err.name !== "TransactionCanceledException") throw err;

    const [pickupReason, carReason] = (err.CancellationReasons ?? []).map((r) => r.Code);

    if (pickupReason === "ConditionalCheckFailed") {
      return { ok: false, status: 409, reason: "already claimed ya screen purani hai, refresh karo" };
    }
    if (carReason === "ConditionalCheckFailed") {
      return { ok: false, status: 409, reason: "not enough seats in car" };
    }
    throw err;
  }
}