// Dainiki (दैनिकी) — Optional 4-digit PIN lock using Web Crypto SHA-256

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt() {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(arr);
}

/**
 * Hash a 4-digit PIN with a per-user random salt.
 * Uses crypto.subtle.digest when available (HTTPS / localhost).
 */
export async function hashPin(pin, salt) {
  const input = `${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  // Simple fallback only for non-secure http LAN testing
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = ((h << 5) + h) ^ input.charCodeAt(i);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export async function verifyPin(pin, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  const actual = await hashPin(pin, salt);
  return actual === expectedHash;
}
