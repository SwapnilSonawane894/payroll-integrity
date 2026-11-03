import { EncryptJWT, jwtDecrypt } from "jose";

async function keyFromSecret(secret: string): Promise<Uint8Array> {
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  return new Uint8Array(digest);
}

export async function sealSession<T extends Record<string, unknown>>(
  payload: T,
  secret: string,
): Promise<string> {
  const key = await keyFromSecret(secret);
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .encrypt(key);
}

export async function unsealSession<T>(
  token: string,
  secret: string,
): Promise<T> {
  const key = await keyFromSecret(secret);
  const { payload } = await jwtDecrypt(token, key);
  return payload as T;
}
