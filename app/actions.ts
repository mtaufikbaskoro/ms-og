"use server";

import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type PasswordState = { status: "success" | "error"; message: string } | null;
const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = "ms-og-session";

function sessionToken() {
  const secret = process.env.SESSION_SECRET || process.env.HOME_PASSWORD_HASH;
  if (!secret) throw new Error("Session signing secret is not configured.");
  return createHmac("sha256", secret).update("ms-og-dashboard-access").digest("hex");
}

export async function hasDashboardAccess() {
  const cookieStore = await cookies();
  const value = cookieStore.get(SESSION_COOKIE)?.value;
  if (!value) return false;
  const expected = sessionToken();
  const actualBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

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

  (await cookies()).set(SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/dashboard");
}
