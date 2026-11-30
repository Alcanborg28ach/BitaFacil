import crypto from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `${salt}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, originalHex] = parts;
  const derivedKey = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  const originalBuffer = Buffer.from(originalHex, "hex");

  if (derivedKey.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(derivedKey, originalBuffer);
}
