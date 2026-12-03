import crypto from "node:crypto";

const SCRYPT_PARAMS: crypto.ScryptOptions = {
  N: 16384,
  r: 8,
  p: 1,
  maxmem: 32 * 1024 * 1024,
};

const SALT_BYTES = 16;
const KEY_BYTES = 64;
const HASH_PREFIX = "scrypt";

/**
 * Valid scrypt hash of an unrecoverable random secret used to equalize login
 * verification timing when a submitted username does not exist.
 */
export const DUMMY_PASSWORD_HASH =
  "scrypt$d19e9aeaaaf9f0ff095265d3fe5c089c$0fc312e63000ca220da8186253a239c291483388d09d3eaa852ee9562abf6b1ae43ecdeae7c779af86f2a42bd4525edf735a9dda4ec6f68a38d25cbaa3b5d66e";

function deriveScryptKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_BYTES, SCRYPT_PARAMS, (err, derived) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derived);
    });
  });
}

/**
 * Hashes a plaintext password using scrypt (N=16384, r=8, p=1) with a fresh
 * 16-byte random salt, encoded as `scrypt$<saltHex>$<hashHex>`.
 */
export async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derivedKey = await deriveScryptKey(plain, salt);
  return `${HASH_PREFIX}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$<saltHex>$<hashHex>`
 * digest using constant-time comparison. Never throws on malformed hashes.
 */
export async function verifyPassword(
  plain: string,
  storedHash: string,
): Promise<boolean> {
  if (typeof plain !== "string" || typeof storedHash !== "string") {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 3) {
    return false;
  }

  const [scheme, saltHex, hashHex] = parts;
  if (
    scheme !== HASH_PREFIX ||
    !/^[0-9a-f]{32}$/i.test(saltHex) ||
    !/^[0-9a-f]{128}$/i.test(hashHex)
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");
  const derivedKey = await deriveScryptKey(plain, salt);

  if (derivedKey.length !== expectedHash.length) {
    return false;
  }

  return crypto.timingSafeEqual(derivedKey, expectedHash);
}
