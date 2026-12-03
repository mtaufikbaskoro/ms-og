"use server";

import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export type PasswordState = { status: "success" | "error"; message: string } | null;
const scryptAsync = promisify(scrypt);

async function matchesPassword(password: string, encodedHash: string) {
  const [algorithm, salt, storedHash] = encodedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !storedHash || !/^[a-f\d]+$/i.test(storedHash)) {
    return false;
  }

  const expected = Buffer.from(storedHash, "hex");
  if (expected.length !== 64) return false;

  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
  return timingSafeEqual(actual, expected);
}

export async function checkPassword(
  _state: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const passwordHash = process.env.HOME_PASSWORD_HASH;
  const password = formData.get("password");

  if (!passwordHash) {
    return { status: "error", message: "Password access is not configured." };
  }

  if (typeof password !== "string" || !(await matchesPassword(password, passwordHash))) {
    return { status: "error", message: "That password didn’t match. Try again." };
  }

  return { status: "success", message: "Password accepted. You can continue." };
}
