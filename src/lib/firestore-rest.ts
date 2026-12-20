const PROJECT = "megillah-data";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const API_KEY = "AIzaSyAvY0JjNesF1guRKnBz5glTgnEJz6eS1Vc";

type FirestoreValue = Record<string, unknown>;

export class FirestoreRestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

function authHeaders(idToken?: string): HeadersInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  return headers;
}

function withKey(url: string, idToken?: string) {
  if (idToken) return url;
  const join = url.includes("?") ? "&" : "?";
  return `${url}${join}key=${API_KEY}`;
}

async function parse(response: Response) {
  const text = await response.text();
  const body = text ? (JSON.parse(text) as { error?: { message?: string; status?: string } }) : {};
  if (!response.ok) {
    throw new FirestoreRestError(
      body.error?.message ?? response.statusText,
      response.status,
      body.error?.status ?? "UNKNOWN",
    );
  }
  return body;
}

export function encodeValue(value: unknown): FirestoreValue {
  if (value == null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => encodeValue(item)) } };
  }
  throw new Error("Unsupported Firestore value.");
}

export function encodeFields(data: Record<string, unknown>) {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, value] of Object.entries(data)) fields[key] = encodeValue(value);
  return { fields };
}

export function decodeValue(value: FirestoreValue): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) {
    const values = (value.arrayValue as { values?: FirestoreValue[] }).values ?? [];
    return values.map((item) => decodeValue(item));
  }
  if ("mapValue" in value) {
    const fields = (value.mapValue as { fields?: Record<string, FirestoreValue> }).fields ?? {};
    return decodeFields(fields);
  }
  return null;
}

export function decodeFields(fields: Record<string, FirestoreValue> | undefined) {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) data[key] = decodeValue(value);
  return data;
}

export function documentIdFromName(name: string) {
  return decodeURIComponent(name.split("/").pop() ?? "");
}

export async function firestoreGet(
  collectionPath: string,
  id: string,
  idToken?: string,
  cache?: RequestCache,
) {
  const url = withKey(
    `${BASE}/${collectionPath}/${encodeURIComponent(id)}`,
    idToken,
  );
  const response = await fetch(url, { headers: authHeaders(idToken), cache });
  if (response.status === 404) return null;
  const body = (await parse(response)) as {
    name: string;
    fields?: Record<string, FirestoreValue>;
  };
  return { id: documentIdFromName(body.name), data: decodeFields(body.fields) };
}

export async function firestoreCreate(
  collectionId: string,
  id: string,
  data: Record<string, unknown>,
  idToken?: string,
) {
  const url = withKey(
    `${BASE}/${collectionId}?documentId=${encodeURIComponent(id)}`,
    idToken,
  );
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(idToken),
    body: JSON.stringify(encodeFields(data)),
  });
  return parse(response);
}

export async function firestoreSet(
  collectionId: string,
  id: string,
  data: Record<string, unknown>,
  idToken?: string,
  mask?: string[],
) {
  const paths = (mask ?? []).map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`).join("&");
  const url = withKey(`${BASE}/${collectionId}/${encodeURIComponent(id)}${paths ? `?${paths}` : ""}`, idToken);
  const response = await fetch(url, {
    method: "PATCH",
    headers: authHeaders(idToken),
    body: JSON.stringify(encodeFields(data)),
  });
  return parse(response);
}

export async function firestoreDelete(collectionId: string, id: string, idToken?: string) {
  const url = withKey(`${BASE}/${collectionId}/${encodeURIComponent(id)}`, idToken);
  const response = await fetch(url, { method: "DELETE", headers: authHeaders(idToken) });
  if (response.status === 404) return;
  await parse(response);
}

type QueryFilter = {
  field: string;
  value: string | number | boolean;
};

export async function firestoreQuery(options: {
  collectionId: string;
  where?: QueryFilter;
  orderBy?: { field: string; direction?: "ASCENDING" | "DESCENDING" };
  limit?: number;
  idToken?: string;
}) {
  const filters = options.where
    ? {
        fieldFilter: {
          field: { fieldPath: options.where.field },
          op: "EQUAL",
          value: encodeValue(options.where.value),
        },
      }
    : undefined;
  const body = {
    structuredQuery: {
      from: [{ collectionId: options.collectionId }],
      ...(filters ? { where: filters } : {}),
      ...(options.orderBy
        ? {
            orderBy: [
              {
                field: { fieldPath: options.orderBy.field },
                direction: options.orderBy.direction ?? "ASCENDING",
              },
            ],
          }
        : {}),
      ...(options.limit ? { limit: options.limit } : {}),
    },
  };
  const url = withKey(`${BASE}:runQuery`, options.idToken);
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(options.idToken),
    body: JSON.stringify(body),
  });
  const rows = (await parse(response)) as {
    document?: { name: string; fields?: Record<string, FirestoreValue> };
  }[];
  return rows
    .filter((row) => row.document)
    .map((row) => ({
      id: documentIdFromName(row.document!.name),
      data: decodeFields(row.document!.fields),
    }));
}

/** Add one to a counter. Creates the document when it does not exist yet. */
export async function firestoreIncrement(collectionId: string, id: string, field: string) {
  const url = withKey(`${BASE}:commit`);
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      writes: [
        {
          transform: {
            document: `projects/${PROJECT}/databases/(default)/documents/${collectionId}/${encodeURIComponent(id)}`,
            fieldTransforms: [{ fieldPath: field, increment: { integerValue: "1" } }],
          },
        },
      ],
    }),
  });
  return parse(response);
}

/** Up to 500 writes. Used to seed the article catalog. */
export async function firestoreCommit(
  writes: { collectionId: string; id: string; data: Record<string, unknown>; mask?: string[] }[],
  idToken?: string,
) {
  const url = withKey(`${BASE}:commit`, idToken);
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(idToken),
    body: JSON.stringify({
      writes: writes.map((write) => ({
        update: {
          name: `projects/${PROJECT}/databases/(default)/documents/${write.collectionId}/${write.id}`,
          fields: encodeFields(write.data).fields,
        },
        ...(write.mask ? { updateMask: { fieldPaths: write.mask } } : {}),
      })),
    }),
  });
  return parse(response);
}
