// ========== bq_client.ts ==========
// NOTA: Se a privateKey em data_bq.ts for o placeholder, atob() irá falhar.
// Isso é esperado. Substitua pelo valor PKCS8 real em Base64 para funcionar.

import { BQ_CREDENTIALS } from "./data_bq";

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

function base64url(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let str = "";
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function base64urlFromString(str: string): string {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\n/g, "")
    .trim();
  const binary = atob(b64); // falha com placeholder — esperado
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) view[i] = binary.charCodeAt(i);
  return buffer;
}

async function getAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && now < tokenExpiry - 60) return cachedToken;

  const header = base64urlFromString(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64urlFromString(
    JSON.stringify({
      iss: BQ_CREDENTIALS.clientEmail,
      scope: "https://www.googleapis.com/auth/bigquery",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );

  const unsignedToken = `${header}.${payload}`;
  const keyData = pemToArrayBuffer(BQ_CREDENTIALS.privateKey);

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const jwt = `${unsignedToken}.${base64url(signatureBuffer)}`;

  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  if (!resp.ok) throw new Error(`Token error: ${resp.status} ${await resp.text()}`);

  const json = await resp.json();
  cachedToken = json.access_token;
  tokenExpiry = now + json.expires_in;
  return cachedToken!;
}

export async function runBigQuery<T>(sql: string): Promise<T[]> {
  const token = await getAccessToken();

  const url = `https://bigquery.googleapis.com/bigquery/v2/projects/${BQ_CREDENTIALS.projectId}/queries`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query: sql, useLegacySql: false }),
  });

  if (!resp.ok) throw new Error(`BQ error: ${resp.status} ${await resp.text()}`);

  const json = await resp.json();
  if (json.error) throw new Error(json.error.message);

  const fields: { name: string }[] = json.schema?.fields ?? [];
  const rows: { f: { v: string }[] }[] = json.rows ?? [];

  return rows.map((row) => {
    const obj: Record<string, unknown> = {};
    fields.forEach((field, i) => {
      obj[field.name] = row.f[i].v;
    });
    return obj as T;
  });
}
