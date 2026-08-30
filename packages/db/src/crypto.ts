import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const VERSION = "scrypt-v1";

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(secret, salt, KEY_LENGTH)) as Buffer;
  return `${VERSION}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifySecret(encoded: string, secret: string): Promise<boolean> {
  const [version, saltValue, hashValue] = encoded.split("$");
  if (version !== VERSION || !saltValue || !hashValue) return false;
  try {
    const salt = Buffer.from(saltValue, "base64url");
    const expected = Buffer.from(hashValue, "base64url");
    if (expected.length !== KEY_LENGTH) return false;
    const actual = (await scrypt(secret, salt, expected.length)) as Buffer;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
