import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

const scrypt = promisify(scryptCallback);
const terminal = createInterface({ input: stdin, output: stdout });

try {
  const password = await terminal.question("Enter the password you want to use: ");
  if (!password) {
    throw new Error("Password cannot be empty.");
  }

  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  stdout.write(`HOME_PASSWORD_HASH=scrypt:${salt}:${hash.toString("hex")}\n`);
} finally {
  terminal.close();
}
