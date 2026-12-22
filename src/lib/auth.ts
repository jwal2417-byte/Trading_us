import type { Profile } from "../types";

/**
 * Device-local sign-in. This is a screen lock, not encryption:
 * journal data stays readable to anyone with access to this browser profile.
 */
const UNLOCK_KEY = "rprotocol:unlocked";

async function hash(passcode: string, salt: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(passcode), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(salt), iterations: 120_000, hash: "SHA-256" },
      key,
      256,
    );
    return "p:" + Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return fallback(passcode, salt);
}

/** Used only on insecure origins where SubtleCrypto is unavailable. */
function fallback(passcode: string, salt: string): string {
  let h = 2166136261;
  for (let round = 0; round < 2000; round++) {
    for (const ch of salt + passcode) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  }
  return "f:" + (h >>> 0).toString(16);
}

export async function withPasscode(profile: Profile, passcode: string | null): Promise<Profile> {
  const { passHash: _h, salt: _s, passLen: _l, ...rest } = profile;
  if (!passcode) return rest;
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return { ...rest, salt, passHash: await hash(passcode, salt), passLen: passcode.length };
}

export async function verifyPasscode(profile: Profile, passcode: string): Promise<boolean> {
  if (!profile.passHash || !profile.salt) return true;
  const actual = profile.passHash.startsWith("f:") ? fallback(passcode, profile.salt) : await hash(passcode, profile.salt);
  return actual === profile.passHash;
}

export const isUnlocked = () => sessionStorage.getItem(UNLOCK_KEY) === "1";
export const markUnlocked = (on: boolean) =>
  on ? sessionStorage.setItem(UNLOCK_KEY, "1") : sessionStorage.removeItem(UNLOCK_KEY);
