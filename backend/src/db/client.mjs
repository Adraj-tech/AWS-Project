import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  QueryCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";

export const TABLE = process.env.TABLE_NAME;

export const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export async function deleteItem(PK, SK) {
  await doc.send(new DeleteCommand({ TableName: TABLE, Key: { PK, SK } }));
}

export const weddingKey = (id) => `WEDDING#${id}`;

export async function putItem(item, { createOnly = false } = {}) {
  await doc.send(
    new PutCommand({
      TableName: TABLE,
      Item: item,
      ...(createOnly && { ConditionExpression: "attribute_not_exists(PK)" }),
    })
  );
  return item;
}

export async function getItem(PK, SK) {
  const res = await doc.send(new GetCommand({ TableName: TABLE, Key: { PK, SK } }));
  return res.Item ?? null;
}

// Ek wedding ke andar kisi prefix wale saare items.
// prefix khaali ho to begins_with nahi lagta (DynamoDB khaali string key par error deta hai).
export async function listItems(PK, prefix = "") {
  const items = [];
  let ExclusiveStartKey;

  const names = { "#pk": "PK" };
  const values = { ":pk": PK };
  let condition = "#pk = :pk";
  if (prefix) {
    names["#sk"] = "SK";
    values[":sk"] = prefix;
    condition += " AND begins_with(#sk, :sk)";
  }

  do {
    const res = await doc.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: condition,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ExclusiveStartKey,
      })
    );
    items.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

// ownerSub: wedding banane wale host ki Cognito id. GSI1 se "meri weddings" bina Scan ke milti hain.
export const ownerKeys = (ownerSub, weddingId) => ({ GSI1PK: `OWNER#${ownerSub}`, GSI1SK: weddingId });

export async function createWedding(id, { name, date, ownerSub }) {
  return putItem(
    {
      PK: weddingKey(id),
      SK: "META",
      type: "wedding",
      name,
      date,
      createdAt: new Date().toISOString(),
      ...(ownerSub && { ownerSub, ...ownerKeys(ownerSub, id) }),
    },
    { createOnly: true }
  );
}

export async function addGuest(weddingId, guestId, guest) {
  // guest: { name, count, wheelchair, elderly, family, legs: [{trainNo, from, to, eta}] }
  const PK = weddingKey(weddingId);
  const { legs = [], ...rest } = guest;

  await putItem({ PK, SK: `GUEST#${guestId}`, type: "guest", guestId, ...rest }, { createOnly: true });

  for (let i = 0; i < legs.length; i++) {
    await putItem({
      PK,
      SK: `LEG#${guestId}#${i + 1}`,
      type: "leg",
      guestId,
      legNo: i + 1,
      delayMin: 0,
      ...legs[i],
    });
  }
  return { guestId, ...rest, legs };
}

// seatsFree: claim hone par ghatega, seats (capacity) same rahegi
export async function addCar(weddingId, carId, car) {
  return putItem(
    { PK: weddingKey(weddingId), SK: `CAR#${carId}`, type: "car", carId, seatsFree: car.seats, ...car },
    { createOnly: true }
  );}

export async function addDriver(weddingId, driverId, driver) {
  return putItem(
    { PK: weddingKey(weddingId), SK: `DRIVER#${driverId}`, type: "driver", driverId, ...driver },
    { createOnly: true }
  );
}

export async function getWeddingData(weddingId) {
  const items = await listItems(weddingKey(weddingId));
  return {
    wedding: items.find((i) => i.SK === "META") ?? null,
    guests: items.filter((i) => i.type === "guest"),
    legs: items.filter((i) => i.type === "leg"),
    cars: items.filter((i) => i.type === "car"),
    drivers: items.filter((i) => i.type === "driver"),
    pickups: items.filter((i) => i.type === "pickup"),
  };
}