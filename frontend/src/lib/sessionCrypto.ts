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

/**
 * Seals a payload. When `ttlSeconds` is given the token expires that many
 * seconds from now (callers pass the remaining absolute session lifetime);
 * otherwise the legacy 8h default applies.
 */
export async function sealSession<T extends Record<string, unknown>>(
  payload: T,
  secret: string,
  ttlSeconds?: number,
): Promise<string> {
  const key = await keyFromSecret(secret);
  const expiry =
    ttlSeconds !== undefined
      ? Math.floor(Date.now() / 1000) + Math.max(1, Math.floor(ttlSeconds))
      : "8h";
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(expiry)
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
