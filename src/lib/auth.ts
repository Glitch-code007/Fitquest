/**
 * Local-only password hashing for the offline persistence mode.
 *
 * NOTE: this is a deterministic, salted hash intended purely to avoid storing
 * plaintext passwords in localStorage. It is NOT cryptographically secure.
 * For production / multi-device accounts, use Supabase Auth (see README).
 */
export function hashPassword(password: string, salt: string): string {
  const input = `${salt}::${password}::fitquest`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let round = 0; round < 512; round++) {
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i) + round;
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function createSalt(): string {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const arr = new Uint32Array(2);
    crypto.getRandomValues(arr);
    return Array.from(arr, (n) => n.toString(16)).join("");
  }
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  return hashPassword(password, salt) === hash;
}
